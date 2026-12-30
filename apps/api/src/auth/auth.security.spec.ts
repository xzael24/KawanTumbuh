import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryRepo } from '../../test/helpers/memory-repo.js';
import { hashPassword, sha256, verifyPassword } from '../common/crypto.util.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import { SocialProvider } from './entities/social-account.entity.js';

function setup() {
  const userRepo = memoryRepo<User>();
  const refresh = memoryRepo<any>();
  const social = memoryRepo<any>();
  const reset = memoryRepo<any>();
  const otp = memoryRepo<any>();
  const codes: string[] = [];
  const email = {
    sendOtpEmail: vi.fn(async (_to: string, code: string) => void codes.push(code)),
    sendResetPasswordEmail: vi.fn(async (_to: string, code: string) => void codes.push(code)),
  };
  const users = new UsersService(userRepo as never);
  const jwt = { issue: vi.fn().mockReturnValue('access'), ttlSeconds: 3600 };
  const auth = new AuthService(
    users, jwt as never, refresh as never, social as never, reset as never, otp as never, email as never,
  );
  const addUser = async (mail: string, extra: Partial<User> = {}) =>
    (await userRepo.save({
      username: mail.split('@')[0],
      email: mail,
      password: hashPassword('rahasia123'),
      emailVerifiedAt: null,
      ...extra,
    })) as User;
  return { auth, userRepo, refresh, social, otp, codes, addUser };
}

function googleReplies(info: Record<string, unknown>) {
  process.env.GOOGLE_CLIENT_ID = 'klien';
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => ({ aud: 'klien', sub: 'g-1', ...info }) })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('refresh token', () => {
  const active = async (s: ReturnType<typeof setup>) => {
    const user = await s.addUser('a@x.id');
    const first = await s.auth.login({ email: user.email, password: 'rahasia123' });
    const other = await s.auth.login({ email: user.email, password: 'rahasia123' });
    return { first, other };
  };
  const revoked = (s: ReturnType<typeof setup>, token: string) =>
    s.refresh.rows.find((r: any) => r.tokenHash === sha256(token))!.revokedAt;

  it('dua refresh bersamaan sama-sama berhasil dan sesi lain tetap hidup', async () => {
    const s = setup();
    const { first, other } = await active(s);
    const body = { refreshToken: first.refreshToken };
    const results = await Promise.all([s.auth.refresh(body), s.auth.refresh(body)]);
    expect(results).toHaveLength(2);
    expect(revoked(s, other.refreshToken)).toBeNull();
  });

  it('token yang dirotasi lebih dari 30 detik lalu ditolak dan semua sesi dicabut', async () => {
    vi.useFakeTimers();
    const s = setup();
    const { first, other } = await active(s);
    await s.auth.refresh({ refreshToken: first.refreshToken });
    vi.advanceTimersByTime(31_000);
    await expect(s.auth.refresh({ refreshToken: first.refreshToken })).rejects.toMatchObject({
      code: 'REFRESH_INVALID',
    });
    expect(revoked(s, other.refreshToken)).not.toBeNull();
  });

  it('token yang dicabut lewat logout tetap ditolak, juga sesaat setelah dirotasi', async () => {
    const s = setup();
    const { first, other } = await active(s);
    await s.auth.refresh({ refreshToken: first.refreshToken });
    await s.auth.logout({ refreshToken: first.refreshToken });
    await expect(s.auth.refresh({ refreshToken: first.refreshToken })).rejects.toMatchObject({
      code: 'REFRESH_INVALID',
    });
    await s.auth.logout({ refreshToken: other.refreshToken });
    await expect(s.auth.refresh({ refreshToken: other.refreshToken })).rejects.toMatchObject({
      code: 'REFRESH_INVALID',
    });
  });
});

describe('login Google', () => {
  const login = (s: ReturnType<typeof setup>, extra: Record<string, unknown> = {}) =>
    s.auth.socialLogin({ provider: SocialProvider.GOOGLE, idToken: 't', ...extra } as never);

  it('email di body tidak membuka akun korban', async () => {
    const s = setup();
    const victim = await s.addUser('korban@x.id');
    googleReplies({ email: 'penyerang@x.id', email_verified: 'true' });
    const session = await login(s, { email: victim.email });
    expect(session.user.id).not.toBe(victim.id);
    expect(session.user.email).toBe('penyerang@x.id');
  });

  it('email_verified bukan "true" ditolak', async () => {
    const s = setup();
    for (const email_verified of ['false', true, undefined]) {
      googleReplies({ email: 'a@x.id', email_verified });
      await expect(login(s)).rejects.toThrow('Token sosial tidak valid');
    }
    expect(s.userRepo.rows).toHaveLength(0);
  });

  it('tanpa email untuk akun yang belum ditautkan dibalas 400', async () => {
    googleReplies({});
    await expect(login(setup())).rejects.toThrow(
      'Akun sosial ini tidak membagikan email. Izinkan akses email atau daftar dengan email.',
    );
  });

  it('dua akun dengan bagian email sama mendapat username berbeda', async () => {
    const s = setup();
    googleReplies({ email: 'budi@x.id', email_verified: 'true', name: 'Budi' });
    const first = await login(s);
    googleReplies({ sub: 'g-2', email: 'budi@y.id', email_verified: 'true', name: 'Budi' });
    const second = await login(s);
    expect([first.user.username, second.user.username]).toEqual(['budi', 'budi2']);
  });

  it('akun belum terverifikasi kehilangan password dan sesi lama', async () => {
    const s = setup();
    const user = await s.addUser('a@x.id');
    const old = await s.auth.login({ email: user.email, password: 'rahasia123' });
    googleReplies({ email: user.email, email_verified: 'true' });
    await login(s);
    const saved = s.userRepo.rows[0];
    expect(verifyPassword('rahasia123', saved.password)).toBe(false);
    expect(saved.emailVerifiedAt).not.toBeNull();
    await expect(s.auth.refresh({ refreshToken: old.refreshToken })).rejects.toMatchObject({
      code: 'REFRESH_INVALID',
    });
  });

  it('akun yang sudah terverifikasi tidak berubah', async () => {
    const s = setup();
    const user = await s.addUser('a@x.id', { emailVerifiedAt: new Date() });
    const old = await s.auth.login({ email: user.email, password: 'rahasia123' });
    googleReplies({ email: user.email, email_verified: 'true' });
    await login(s);
    expect(verifyPassword('rahasia123', s.userRepo.rows[0].password)).toBe(true);
    await expect(s.auth.refresh({ refreshToken: old.refreshToken })).resolves.toBeDefined();
  });
});

describe('OTP', () => {
  let s: ReturnType<typeof setup>;
  const email = 'a@x.id';
  const verify = (code: string) => s.auth.verifyOtp({ email, code });
  const wrong = () => (s.codes.at(-1) === '000000' ? '111111' : '000000');

  beforeEach(async () => {
    s = setup();
    await s.addUser(email);
    await s.auth.sendOtp({ email });
  });

  it('percobaan ke-3 yang benar tetap berhasil', async () => {
    await expect(verify(wrong())).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(verify(wrong())).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(verify(s.codes[0])).resolves.toMatchObject({ success: true });
    expect(s.userRepo.rows[0].emailVerifiedAt).not.toBeNull();
  });

  it('3 kali salah mengunci, termasuk untuk kode yang benar', async () => {
    await expect(verify(wrong())).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(verify(wrong())).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await expect(verify(wrong())).rejects.toMatchObject({ code: 'OTP_LOCKED', status: 429 });
    await expect(verify(s.codes[0])).rejects.toMatchObject({ code: 'OTP_LOCKED' });
  });

  it('kode baru menghanguskan kode lama', async () => {
    await s.auth.sendOtp({ email });
    if (s.codes[0] !== s.codes[1]) {
      await expect(verify(s.codes[0])).rejects.toMatchObject({ code: 'OTP_INVALID' });
    }
    await expect(verify(s.codes[1])).resolves.toMatchObject({ success: true });
  });

  it('kode kedaluwarsa', async () => {
    vi.useFakeTimers({ now: Date.now() + 6 * 60_000 });
    await expect(verify(s.codes[0])).rejects.toMatchObject({ code: 'OTP_EXPIRED' });
  });

  it('pesan send-otp sama untuk email terdaftar dan tidak', async () => {
    const known = await s.auth.sendOtp({ email });
    const unknown = await s.auth.sendOtp({ email: 'tidak@ada.id' });
    expect(known).toEqual(unknown);
  });

  it('forgot-password tidak pernah memuat kode', async () => {
    const result = await s.auth.forgotPassword({ email });
    expect(Object.keys(result)).toEqual(['success', 'message']);
  });
});
