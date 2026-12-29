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
  const otp = { findOne: vi.fn(), save: vi.fn(), create: vi.fn((x) => x), update: vi.fn() };
  const emailService = { sendOtpEmail: vi.fn().mockResolvedValue(true) };
  Object.assign(users, overrides.users ?? {});
  return new AuthService(
    users as never,
    jwt as never,
    refresh as never,
    social as never,
    reset as never,
    otp as never,
    emailService as never,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('socialLogin google', () => {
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

describe('socialLogin facebook code', () => {
  it('code ditukar ke access token, diverifikasi, dan sesssi dibuat', async () => {
    process.env.FACEBOOK_APP_ID = 'test-app-id';
    process.env.FACEBOOK_APP_SECRET = 'test-app-secret';

    const fetchCalls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      fetchCalls.push(url);
      if (url.includes('oauth/access_token')) {
        return { ok: true, json: async () => ({ access_token: 'fb-access-token-123' }) };
      }
      if (url.includes('debug_token')) {
        return {
          ok: true,
          json: async () => ({
            data: { is_valid: true, app_id: 'test-app-id' },
          }),
        };
      }
      return { ok: true, json: async () => ({ id: 'fb-123', email: 'fb@test.com' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const users = {
      findByEmail: vi.fn().mockResolvedValue(null),
      existsByUsername: vi.fn().mockResolvedValue(false),
      findById: vi.fn().mockResolvedValue({ id: 'u-1', username: 'fb_user', email: 'fb@test.com' }),
      create: vi.fn().mockResolvedValue({ id: 'u-1', username: 'fb_user', email: 'fb@test.com' }),
    };
    const jwt = { issue: vi.fn().mockReturnValue('access-jwt'), ttlSeconds: 100 };
    const refresh = {
      findOne: vi.fn(),
      save: vi.fn(),
      create: vi.fn((x: any) => x),
      update: vi.fn(),
    };
    const social = {
      findOne: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue({ id: 'sa-1' }),
      create: vi.fn((x: any) => x),
    };
    const reset = {
      findOne: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    };
    const otp = { findOne: vi.fn(), save: vi.fn(), create: vi.fn((x) => x), update: vi.fn() };
    const emailService = {} as never;
    const svc = new AuthService(
      users as never,
      jwt as never,
      refresh as never,
      social as never,
      reset as never,
      otp as never,
      emailService as never,
    );

    const res = await svc.socialLogin({
      provider: SocialProvider.FACEBOOK,
      code: 'fb-auth-code-xyz',
    } as never);

    // User dibuat (karena tidak ditemukan sebelumnya)
    expect(users.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'fb@test.com' }),
    );
    // Sesi dibuat dengan token JWT
    expect(res.accessToken).toBe('access-jwt');
    // Facebook code flow memakai oauth/access_token fetch
    expect(fetchCalls.length).toBeGreaterThanOrEqual(2);
    // Tidak ada error
    expect(res.user.username).toBe('fb_user');
    expect(res.user.email).toBe('fb@test.com');
  });
  afterEach(() => {
    delete process.env.FACEBOOK_APP_ID;
    delete process.env.FACEBOOK_APP_SECRET;
    vi.unstubAllGlobals();
  });
});