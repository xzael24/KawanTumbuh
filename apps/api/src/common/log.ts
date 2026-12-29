/** Satu baris JSON per kejadian. Jangan memasukkan password, token, email, teks baca, atau isi file. */
export function logJson(level: 'info' | 'warn' | 'error', fields: Record<string, unknown>): void {
  if (process.env.NODE_ENV === 'test') return;
  process.stdout.write(`${JSON.stringify({ level, time: new Date().toISOString(), ...fields })}\n`);
}
