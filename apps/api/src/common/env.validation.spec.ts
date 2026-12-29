import { validateEnv } from './env.validation.js';

describe('validateEnv', () => {
  it('menolak JWT_SECRET kosong', () => {
    expect(() => validateEnv({})).toThrow('JWT_SECRET wajib diisi');
    expect(() => validateEnv({ JWT_SECRET: '  ' })).toThrow('JWT_SECRET wajib diisi');
  });

  it('di production menolak secret pendek atau contoh', () => {
    for (const JWT_SECRET of [
      'pendek',
      'kawantumbuh-dev-secret-change-me',
      'ganti-dengan-secret-acak-minimal-32-karakter',
      'ganti-dengan-random-string-minimal-32-karakter-saat-production',
    ]) {
      expect(() => validateEnv({ NODE_ENV: 'production', JWT_SECRET })).toThrow('production');
    }
  });

  it('menerima secret yang wajar', () => {
    expect(() => validateEnv({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(64) })).not.toThrow();
    expect(() => validateEnv({ JWT_SECRET: 'dev' })).not.toThrow();
  });
});
