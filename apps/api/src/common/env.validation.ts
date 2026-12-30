/** Nilai contoh yang diketahui umum, tidak boleh dipakai di production. */
const KNOWN_SECRETS = [
  'ganti-dengan-random-string-minimal-32-karakter-saat-production',
  'ganti-dengan-secret-acak-minimal-32-karakter',
  'kawantumbuh-dev-secret-change-me',
];

export function validateEnv(env: Record<string, unknown>): Record<string, unknown> {
  const secret = typeof env.JWT_SECRET === 'string' ? env.JWT_SECRET.trim() : '';
  if (!secret) {
    throw new Error('JWT_SECRET wajib diisi. Lihat apps/api/.env.example.');
  }
  if (env.NODE_ENV === 'production' && (secret.length < 32 || KNOWN_SECRETS.includes(secret))) {
    throw new Error(
      'JWT_SECRET di production minimal 32 karakter dan bukan nilai contoh. Buat dengan: openssl rand -hex 32',
    );
  }
  return env;
}
