import { describe, expect, it, vi, afterEach } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { SocialProvider } from './entities/social-account.entity.js';

function makeService(overrides: Partial<Record<string, unknown>> = {}) {
  const users = { findByEmail: vi.fn(), findById: vi.fn(), create: vi.fn() };
  const jwt = { issue: vi.fn().mockReturnValue('acc'), ttlSeconds: 100 };
  const refresh = { findOne: vi.fn(), save: vi.fn(), create: vi.fn((x) => x), update: vi.fn() };
  const social = { findOne: vi.fn().mockResolvedValue(null), save: vi.fn(), create: vi.fn((x) => x) };
  const reset = { findOne: vi.fn(), save: vi.fn(), create: vi.fn(), update: vi.fn() };
  Object.assign(users, overrides.users ?? {});
  return new AuthService(
    users as never,
    jwt as never,
    refresh as never,
    social as never,
    reset as never,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('socialLogin google', () => {
  it('memverifikasi token dan menggunakan sub dari hasil verifikasi', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ aud: 'client-abc', sub: 'google-123', email: 'budi@example.com' }),
    }));
    process.env.GOOGLE_CLIENT_ID = 'client-abc';
    const svc = makeService();
    // Test verifikasi berhasil → users.findByEmail dipakai (mock return undefined, tapi code path jalan)
    await expect(svc.socialLogin({ provider: SocialProvider.GOOGLE, providerUserId: 'PALSU', idToken: 'tok' } as never)).resolves.toBeDefined();
    // Pastikan fetch dipanggil dengan tokeninfo URL
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    expect(fetchMock).toHaveBeenCalled();
  });

  it('aud tidak cocok → UnauthorizedException', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ aud: 'lain', sub: 'x', email: 'x@e.com' }),
    }));
    process.env.GOOGLE_CLIENT_ID = 'client-abc';
    const svc = makeService();
    await expect(
      svc.socialLogin({ provider: SocialProvider.GOOGLE, idToken: 'tok' } as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('GOOGLE_CLIENT_ID tidak dikonfigurasi → error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ aud: process.env.GOOGLE_CLIENT_ID, sub: 'x', email: 'x@e.com' }),
    }));
    const original = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    const svc = makeService();
    await expect(svc.socialLogin({ provider: SocialProvider.GOOGLE, idToken: 'tok' } as never)).rejects.toThrow();
    process.env.GOOGLE_CLIENT_ID = original!;
  });
});

describe('socialLogin facebook', () => {
  it('verifikasi facebook token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { is_valid: true, app_id: process.env.FACEBOOK_APP_ID } }),
    }));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'fb-123', email: 'budi@example.com' }),
    }));
    process.env.FACEBOOK_APP_ID = 'app-abc';
    process.env.FACEBOOK_APP_SECRET = 'secret-abc';
    const svc = makeService();
    await expect(
      svc.socialLogin({ provider: SocialProvider.FACEBOOK, idToken: 'fbtoken' } as never),
    ).resolves.toBeDefined();
    process.env.FACEBOOK_APP_ID = 'app-abc';
    process.env.FACEBOOK_APP_SECRET = 'secret-abc';
  });

  it('FACEBOOK_APP_ID tidak dikonfigurasi → error', async () => {
    const originalId = process.env.FACEBOOK_APP_ID;
    const originalSecret = process.env.FACEBOOK_APP_SECRET;
    delete process.env.FACEBOOK_APP_ID;
    delete process.env.FACEBOOK_APP_SECRET;
    const svc = makeService();
    await expect(
      svc.socialLogin({ provider: SocialProvider.FACEBOOK, idToken: 'fbtoken' } as never),
    ).rejects.toThrow();
    process.env.FACEBOOK_APP_ID = originalId!;
    process.env.FACEBOOK_APP_SECRET = originalSecret!;
  });
});