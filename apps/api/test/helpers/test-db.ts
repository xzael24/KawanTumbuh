/**
 * Database khusus uji. Alamatnya dari TEST_DATABASE_URL (variabel lingkungan atau .env).
 * Uji yang memakainya mengosongkan database, jadi alamat yang sama dengan DATABASE_URL ditolak.
 */
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import pg from 'pg';

const file = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
const value = (key: string) => (process.env[key] ?? file[key])?.trim() || undefined;

/** Host, port, dan nama database; kredensial dan parameter tidak membedakan database. */
function target(url: string): string {
  const { hostname, port, pathname } = new URL(url);
  const host = ['localhost', '[::1]'].includes(hostname) ? '127.0.0.1' : hostname.toLowerCase();
  return `${host}:${port || '5432'}${decodeURIComponent(pathname)}`;
}

export function assertSeparate(testUrl: string, appUrl: string | undefined): void {
  if (appUrl && target(testUrl) === target(appUrl)) {
    throw new Error('TEST_DATABASE_URL sama dengan DATABASE_URL; uji menolak menghapus data.');
  }
}

export const testDatabaseUrl = value('TEST_DATABASE_URL');
const appDatabaseUrl = value('DATABASE_URL');
if (testDatabaseUrl) assertSeparate(testDatabaseUrl, appDatabaseUrl);
else process.stderr.write('Uji database DILEWATI: TEST_DATABASE_URL kosong.\n');

export async function emptyDatabase(): Promise<void> {
  assertSeparate(testDatabaseUrl!, appDatabaseUrl);
  const client = new pg.Client({ connectionString: testDatabaseUrl });
  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  } finally {
    await client.end();
  }
}
