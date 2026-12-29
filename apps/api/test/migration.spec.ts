/** Migrasi diuji dari database kosong dan dari database lama. Membutuhkan TEST_DATABASE_URL. */
import { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { verifyPassword } from '../src/common/crypto.util.js';
import { buildDataSourceOptions } from '../src/database/data-source.js';
import { migrations } from '../src/database/migrations/index.js';
import { emptyDatabase, testDatabaseUrl } from './helpers/test-db.js';

const COUNTS: [table: string, where: string, expected: number][] = [
  ['screening_items', `module_type = 'dyscalculia'`, 90],
  ['screening_items', `module_type = 'dyslexia'`, 18],
  ['screening_items', `module_type = 'dysgraphia'`, 9],
  ['questionnaire_items', 'true', 26],
  ['questionnaire_items', `module_type = 'dyslexia'`, 13],
  ['questionnaire_items', `module_type = 'dysgraphia'`, 7],
  ['questionnaire_items', `module_type = 'dyscalculia'`, 6],
  ['recommendations', 'true', 6],
  ['treatment_programs', 'true', 3],
  ['treatment_sessions', 'true', 63],
  ['treatment_questions', 'true', 0],
  ['articles', 'true', 12],
];

describe.skipIf(!testDatabaseUrl)('migrasi', () => {
  let db: DataSource | undefined;

  const connect = async (count = migrations.length) => {
    await db?.destroy();
    db = await new DataSource({
      ...buildDataSourceOptions(testDatabaseUrl),
      migrations: migrations.slice(0, count),
    } as never).initialize();
    return db;
  };

  beforeEach(emptyDatabase);
  afterEach(async () => {
    await db?.destroy();
    db = undefined;
  });

  /** Sama dengan `npm run migration:check`: entity dan skema tidak boleh berbeda. */
  const expectNoDrift = async (source: DataSource) => {
    const pending = await source.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  };

  const expectCompleteDatabase = async (source: DataSource) => {
    const tables = await source.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> 'migrations'`,
    );
    expect(tables).toHaveLength(19);
    for (const [table, where, expected] of COUNTS) {
      const [{ count }] = await source.query(`SELECT count(*) FROM "${table}" WHERE ${where}`);
      expect(Number(count), `${table} ${where}`).toBe(expected);
    }
    await expectNoDrift(source);
  };

  it('dari database kosong: 19 tabel, isi bank lengkap, dan bisa dibatalkan lalu dijalankan lagi', async () => {
    const source = await connect();
    await source.runMigrations();
    await expectCompleteDatabase(source);

    for (let i = 0; i < 2; i++) await source.undoLastMigration();
    await source.runMigrations();
    await expectCompleteDatabase(source);
  }, 60_000);

  it('dari database lama: akun dan anak tetap ada, PIN dan waktu terbawa', async () => {
    const old = await connect(2);
    await old.runMigrations();
    const [user] = await old.query(
      `INSERT INTO users (username, email, password, terms_accepted_at, created_at)
       VALUES ('lama', 'Lama@Contoh.test', 'hash', '2026-01-02 03:04:05', '2026-01-02 03:04:05') RETURNING id`,
    );
    const addChild = (name: string, pin: string | null, createdAt: string) =>
      old.query(
        `INSERT INTO children (user_id, name, gender, date_of_birth, photo, parent_pin, created_at)
         VALUES ($1, $2, 'male', '2018-05-05', 'data:image/png;base64,AAAA', $3, $4) RETURNING id`,
        [user.id, name, pin, createdAt],
      );
    const [[withPin], [withoutPin]] = [
      await addChild('Ber-PIN', '4321', '2026-02-01 00:00:00'),
      await addChild('Tanpa PIN', null, '2026-03-01 00:00:00'),
    ];

    const source = await connect();
    await source.runMigrations();

    const users = await source.query('SELECT * FROM users');
    expect(users).toHaveLength(1);
    expect(users[0].email).toBe('lama@contoh.test');
    expect(users[0].active_child_id).toBe(withoutPin.id);
    expect(users[0].created_at.toISOString()).toBe('2026-01-02T03:04:05.000Z');
    expect(users[0].terms_accepted_at.toISOString()).toBe('2026-01-02T03:04:05.000Z');
    expect(users[0].email_verified_at.toISOString()).toBe('2026-01-02T03:04:05.000Z');

    const children = await source.query('SELECT * FROM children ORDER BY created_at');
    expect(children.map((c: any) => c.id)).toEqual([withPin.id, withoutPin.id]);
    expect(verifyPassword('4321', children[0].parent_pin_hash)).toBe(true);
    expect(verifyPassword('1111', children[0].parent_pin_hash)).toBe(false);
    expect(children[1].parent_pin_hash).toBeNull();
    for (const child of children) expect(Object.keys(child)).not.toEqual(expect.arrayContaining(['parent_pin', 'photo']));

    await expectCompleteDatabase(source);
  }, 60_000);
});
