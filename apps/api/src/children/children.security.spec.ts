import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDataSource } from '../../test/helpers/fake-data-source.js';
import { memoryRepo } from '../../test/helpers/memory-repo.js';
import { AccountService } from '../account/account.service.js';
import { SocialAccount, SocialProvider } from '../auth/entities/social-account.entity.js';
import { IdentityService } from '../auth/identity.service.js';
import { hashPassword, verifyPassword } from '../common/crypto.util.js';
import { SessionStatus } from '../common/enums.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { ChildrenService } from './children.service.js';
import { Child, Gender } from './entities/child.entity.js';

async function setup() {
  const users = memoryRepo<User>([{ id: 'u1', password: hashPassword('rahasia123'), activeChildId: null }]);
  const children = memoryRepo<Child>();
  const sessions = memoryRepo<ScreeningSession>();
  const social = memoryRepo<SocialAccount>([
    { userId: 'u1', provider: SocialProvider.GOOGLE, providerUserId: 'g-1' },
  ]);
  const identity = new IdentityService(users as never, social as never);
  const media = memoryRepo();
  const storage = { delete: vi.fn(async (_key: string) => undefined) };
  const service = new ChildrenService(
    children as never,
    users as never,
    sessions as never,
    fakeDataSource([[Child, children], [User, users], [ScreeningSession, sessions]]) as never,
    identity,
    media as never,
    storage as never,
  );
  const account = new AccountService(
    new UsersService(users as never),
    identity,
    users as never,
    children as never,
    sessions as never,
    social as never,
    memoryRepo() as never,
    media as never,
    storage as never,
  );
  const child = await service.create('u1', {
    name: 'Bima',
    gender: Gender.MALE,
    dateOfBirth: `${new Date().getFullYear() - 8}-01-01`,
    parentPin: '1234',
  });
  return { service, account, users, children, sessions, child, storage };
}

let s: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => {
  s = await setup();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('PIN', () => {
  const wrong = () => s.service.verifyPin('u1', s.child.id, '0000');
  const right = () => s.service.verifyPin('u1', s.child.id, '1234');

  it('tidak disimpan polos dan tidak dikirim balik', () => {
    expect(s.children.rows[0].parentPinHash).not.toContain('1234');
    expect(JSON.stringify(s.child)).not.toContain('parentPin');
  });

  it('5 kali salah mengunci 15 menit, lalu hitungan mulai dari nol', async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 4; i++) await expect(wrong()).rejects.toMatchObject({ code: 'WRONG_PIN' });
    await expect(wrong()).rejects.toMatchObject({ code: 'PIN_LOCKED', status: 429 });
    await expect(right()).rejects.toMatchObject({ code: 'PIN_LOCKED' });
    vi.advanceTimersByTime(15 * 60_000 + 1);
    await expect(wrong()).rejects.toMatchObject({ code: 'WRONG_PIN' });
    await expect(right()).resolves.toBeUndefined();
  });

  it('reset dengan password salah ditolak dan PIN lama tetap berlaku', async () => {
    await expect(
      s.service.resetPin('u1', s.child.id, { newPin: '9999', password: 'salah' }),
    ).rejects.toMatchObject({ code: 'WRONG_PASSWORD' });
    await expect(right()).resolves.toBeUndefined();
  });

  it('reset berhasil membuka kunci', async () => {
    for (let i = 0; i < 5; i++) await wrong().catch(() => undefined);
    await s.service.resetPin('u1', s.child.id, { newPin: '9999', password: 'rahasia123' });
    await expect(s.service.verifyPin('u1', s.child.id, '9999')).resolves.toBeUndefined();
  });

  it('ganti PIN butuh PIN lama', async () => {
    await expect(s.service.setPin('u1', s.child.id, { newPin: '5555' })).rejects.toMatchObject({
      code: 'WRONG_PIN',
    });
    await s.service.setPin('u1', s.child.id, { newPin: '5555', currentPin: '1234' });
    expect(verifyPassword('5555', s.children.rows[0].parentPinHash!)).toBe(true);
  });
});

describe('konfirmasi Google', () => {
  const reply = (info: Record<string, unknown>) => {
    process.env.GOOGLE_CLIENT_ID = 'klien';
    const body = { aud: 'klien', sub: 'g-1', iat: String(Math.floor(Date.now() / 1000)), ...info };
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => body })));
  };
  const reset = () => s.service.resetPin('u1', s.child.id, { newPin: '9999', googleIdToken: 't' });
  const remove = () => s.account.deleteAccount('u1', { googleIdToken: 't' });

  it('akun yang sama diterima', async () => {
    reply({});
    await reset();
    await remove();
    expect(s.users.rows).toHaveLength(0);
  });

  it.each([
    ['akun Google lain', { sub: 'g-lain' }],
    ['aud salah', { aud: 'klien-lain' }],
    ['token lebih dari 10 menit', { iat: String(Math.floor(Date.now() / 1000) - 601) }],
  ])('%s ditolak tanpa mengubah apa pun', async (_name, info) => {
    reply(info);
    const hash = s.children.rows[0].parentPinHash;
    await expect(reset()).rejects.toMatchObject({ code: 'GOOGLE_CONFIRM_FAILED', status: 400 });
    await expect(remove()).rejects.toMatchObject({ code: 'GOOGLE_CONFIRM_FAILED' });
    expect(s.children.rows[0].parentPinHash).toBe(hash);
    expect(s.users.rows).toHaveLength(1);
  });

  it('keduanya kosong atau keduanya diisi ditolak', async () => {
    for (const dto of [{}, { password: 'rahasia123', googleIdToken: 't' }]) {
      await expect(s.account.deleteAccount('u1', dto)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    }
  });
});

describe('kepemilikan dan keadaan khusus', () => {
  it('akun lain mendapat 404', async () => {
    for (const call of [
      () => s.service.get('u2', s.child.id),
      () => s.service.update('u2', s.child.id, { name: 'X' }),
      () => s.service.remove('u2', s.child.id),
      () => s.service.verifyPin('u2', s.child.id, '1234'),
      () => s.account.setActiveChild('u2', s.child.id),
    ]) {
      await expect(call()).rejects.toMatchObject({ status: 404 });
    }
    expect(s.children.rows).toHaveLength(1);
  });

  it('anak 14 tahun yang belum skrining: nextStep home dan nama masih bisa diubah', async () => {
    s.children.rows[0].dateOfBirth = `${new Date().getFullYear() - 15}-01-01`;
    await expect(s.account.profile('u1')).resolves.toMatchObject({ nextStep: 'home' });
    await expect(s.service.update('u1', s.child.id, { name: 'Baru' })).resolves.toMatchObject({ name: 'Baru' });
  });

  it('nextStep screening untuk anak yang belum selesai skrining', async () => {
    await expect(s.account.profile('u1')).resolves.toMatchObject({ nextStep: 'screening' });
    await s.sessions.save({ childId: s.child.id, status: SessionStatus.COMPLETED });
    await expect(s.account.profile('u1')).resolves.toMatchObject({ nextStep: 'home' });
  });

  it('anak dengan sesi berjalan tidak bisa dihapus', async () => {
    await s.sessions.save({
      id: 's1',
      childId: s.child.id,
      status: SessionStatus.IN_PROGRESS,
      expiresAt: new Date(Date.now() + 1000),
    });
    await expect(s.service.remove('u1', s.child.id)).rejects.toMatchObject({
      code: 'SESSION_IN_PROGRESS',
      details: { sessionId: 's1' },
    });
  });

  it('menghapus anak menghapus folder filenya', async () => {
    await s.service.remove('u1', s.child.id);
    expect(s.storage.delete).toHaveBeenCalledWith(`children/${s.child.id}`);
  });

  it('umur di luar batas ditolak', async () => {
    await expect(
      s.service.create('u1', { name: 'A', gender: Gender.MALE, dateOfBirth: '2025-01-01', parentPin: '1111' }),
    ).rejects.toMatchObject({ code: 'CHILD_OUT_OF_RANGE', status: 422 });
  });
});
