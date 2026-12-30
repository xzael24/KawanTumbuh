/**
 * Perilaku yang hanya bisa dibuktikan di PostgreSQL asli: transaksi, kunci baris,
 * constraint, cascade, dan tipe numeric. Membutuhkan TEST_DATABASE_URL.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TreatmentsService } from '../src/treatments/treatments.service.js';
import { checkerboard } from './helpers/images.js';
import { PASSWORD, startDatabaseApp } from './helpers/db-app.js';
import { testDatabaseUrl } from './helpers/test-db.js';

/** Semua tabel berisi data milik pengguna. */
const USER_TABLES = [
  'users',
  'children',
  'refresh_tokens',
  'screening_sessions',
  'screening_modules',
  'dyscalculia_trials',
  'media_assets',
  'questionnaire_answers',
  'treatment_attempts',
];

const files = (dir: string): string[] =>
  !existsSync(dir)
    ? []
    : readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
      );

describe.skipIf(!testDatabaseUrl)('database asli', () => {
  let t: Awaited<ReturnType<typeof startDatabaseApp>>;
  let db: DataSource;

  beforeAll(async () => {
    t = await startDatabaseApp();
    db = t.app.get(DataSource);
  }, 60_000);

  afterAll(async () => {
    await t?.stop();
  });

  const count = async (table: string, where = 'true', params: unknown[] = []) =>
    Number((await db.query(`SELECT count(*) FROM "${table}" WHERE ${where}`, params))[0].count);

  it('complete yang gagal di tengah tidak menyimpan apa pun', async () => {
    const auth = await t.register();
    const sessionId = await t.scoredSession(auth, await t.addChild(auth));
    // Gagal pada tulisan terakhir: jawaban dan nilai modul sudah ditulis dalam transaksi.
    await db.query(`
      CREATE FUNCTION uji_gagal() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'sengaja gagal'; END $$;
      CREATE TRIGGER uji_gagal BEFORE UPDATE ON screening_sessions FOR EACH ROW
        WHEN (NEW.status = 'completed') EXECUTE FUNCTION uji_gagal()`);
    try {
      expect((await t.complete(auth, sessionId)).status).toBe(500);
      expect(await count('questionnaire_answers', 'session_id = $1', [sessionId])).toBe(0);
      expect(await count('screening_modules', 'session_id = $1 AND final_score IS NOT NULL', [sessionId])).toBe(0);
      expect(await count('screening_sessions', `id = $1 AND status = 'in_progress' AND report IS NULL`, [sessionId])).toBe(1);
    } finally {
      await db.query('DROP TRIGGER uji_gagal ON screening_sessions; DROP FUNCTION uji_gagal()');
    }
    expect((await t.complete(auth, sessionId)).status).toBe(200);
  }, 60_000);

  it('complete bersamaan hanya menghasilkan satu laporan', async () => {
    const auth = await t.register();
    const sessionId = await t.scoredSession(auth, await t.addChild(auth));
    const answers = await t.answers(auth);
    const replies = await Promise.all(
      Array.from({ length: 6 }, () =>
        t.http().post(`/api/v1/screenings/${sessionId}/complete`).set(auth).send({ answers }),
      ),
    );
    expect(replies.map((r) => r.status)).toEqual(Array(6).fill(200));
    for (const reply of replies) expect(reply.body).toEqual(replies[0].body);
    expect(await count('questionnaire_answers', 'session_id = $1', [sessionId])).toBe(26);
  }, 60_000);

  it('dua sesi in_progress untuk satu anak ditolak', async () => {
    const auth = await t.register();
    const childId = await t.addChild(auth);
    const replies = await Promise.all(Array.from({ length: 12 }, () => t.startScreening(auth, childId)));
    expect(replies.map((r) => r.status)).toEqual(Array(12).fill(201));
    expect(await count('screening_sessions', 'child_id = $1', [childId])).toBe(1);
    await expect(
      db.query(
        `INSERT INTO screening_sessions (user_id, child_id, kind, status, consent_at, child_age_months, level,
           questionnaire_version, client_request_id, stimulus, started_at, expires_at)
         SELECT user_id, child_id, kind, status, consent_at, child_age_months, level,
           questionnaire_version, gen_random_uuid(), stimulus, started_at, expires_at
         FROM screening_sessions WHERE child_id = $1`,
        [childId],
      ),
    ).rejects.toMatchObject({ driverError: { code: '23505', constraint: 'UQ_screening_sessions_running' } });
  }, 60_000);

  it('attempt treatment dengan startedAt sama tidak tercatat dua kali, juga saat bersamaan', async () => {
    const auth = await t.register();
    const childId = await t.addChild(auth);
    expect((await t.complete(auth, await t.scoredSession(auth, childId))).status).toBe(200);
    const startedAt = new Date().toISOString();
    const send = () =>
      t
        .http()
        .post(`/api/v1/children/${childId}/treatments/dyslexia/sessions/1/complete`)
        .set(auth)
        .send({ startedAt, durationSec: 60, correct: 2, total: 3 });
    // Lebih banyak dari ukuran pool koneksi (10).
    const replies = await Promise.all(Array.from({ length: 24 }, send));
    expect(replies.map((r) => r.status)).toEqual(Array(24).fill(201));
    expect(new Set(replies.map((r) => r.body.attempt.id)).size).toBe(1);
    expect(await count('treatment_attempts', 'child_id = $1', [childId])).toBe(1);
  }, 30_000);

  it('gangguan setelah attempt tersimpan tidak menghapus foto treatment', async () => {
    const auth = await t.register();
    const childId = await t.addChild(auth);
    expect((await t.complete(auth, await t.scoredSession(auth, childId))).status).toBe(200);
    const service = t.app.get(TreatmentsService) as any;
    const original = service.context;
    let calls = 0;
    // Panggilan kedua terjadi setelah transaksi selesai.
    service.context = function (...args: unknown[]) {
      if (++calls === 2) throw new Error('sengaja gagal');
      return original.apply(this, args);
    };
    const startedAt = new Date().toISOString();
    const image = await checkerboard(20, 230);
    const send = () =>
      t
        .http()
        .post(`/api/v1/children/${childId}/treatments/dysgraphia/sessions/1/complete`)
        .set(auth)
        .field('startedAt', startedAt)
        .field('durationSec', '60')
        .attach('image', image, 'latihan.png');
    try {
      expect((await send()).status).toBe(500);
    } finally {
      service.context = original;
    }
    const again = await send();
    expect(again.status).toBe(201);
    expect((await t.http().get(`/api/v1/media/${again.body.mediaId}`).set(auth)).status).toBe(200);
    expect(await count('treatment_attempts', 'child_id = $1', [childId])).toBe(1);
  }, 60_000);

  it('nilai numeric terbaca sebagai angka', async () => {
    const auth = await t.register();
    const childId = await t.addChild(auth);
    const done = await t.complete(auth, await t.scoredSession(auth, childId));
    const dysgraphia = done.body.results.find((r: any) => r.type === 'dysgraphia');
    expect([dysgraphia.testScore, dysgraphia.confidence]).toEqual([20.55, 80.25]);
    for (const result of done.body.results) expect(typeof result.questionnaireScore).toBe('number');

    await t
      .http()
      .post(`/api/v1/children/${childId}/treatments/dyslexia/sessions/1/complete`)
      .set(auth)
      .send({ startedAt: new Date().toISOString(), durationSec: 60, correct: 2, total: 3 })
      .expect(201);
    const history = await t.http().get(`/api/v1/children/${childId}/treatment-history`).set(auth).expect(200);
    expect(history.body.items[0].score).toBe(66.67);
    const [module] = await db.getRepository('ScreeningModule').find({ where: { type: 'dysgraphia' }, take: 1 });
    expect(typeof module.testScore).toBe('number');
    expect(typeof module.confidence).toBe('number');
  }, 60_000);

  /** Anak dengan baris di semua tabel dan file foto, foto treatment, serta rekaman tertunda. */
  async function fullChild(auth: { Authorization: string }) {
    const childId = await t.addChild(auth);
    expect((await t.complete(auth, await t.scoredSession(auth, childId))).status).toBe(200);
    await t
      .http()
      .post(`/api/v1/children/${childId}/treatments/dysgraphia/sessions/1/complete`)
      .set(auth)
      .field('startedAt', new Date().toISOString())
      .field('durationSec', '60')
      .attach('image', await checkerboard(20, 230), 'latihan.png')
      .expect(201);
    const running = (await t.startScreening(auth, childId).expect(201)).body.id;
    await t.dyscalculia(auth, running).expect(200);
    t.down.add('/analyze/audio');
    await t.dyslexia(auth, running, 1).expect(503);
    t.down.delete('/analyze/audio');
    // Sesi berjalan yang belum hangus menolak penghapusan anak.
    await db.query(`UPDATE screening_sessions SET expires_at = now() - interval '1 minute' WHERE id = $1`, [running]);
    return childId;
  }

  it('hapus anak dan hapus akun menghapus semua data dan file', async () => {
    await db.query('DELETE FROM users');
    for (const file of files(t.storage)) await import('node:fs/promises').then((fs) => fs.rm(file));

    const auth = await t.register();
    const childId = await fullChild(auth);
    for (const table of USER_TABLES) expect(await count(table), table).toBeGreaterThan(0);
    // foto skrining, foto treatment, rekaman tertunda
    expect(files(t.storage)).toHaveLength(3);

    await t.http().delete(`/api/v1/children/${childId}`).set(auth).expect(204);
    for (const table of USER_TABLES.slice(1).filter((n) => n !== 'refresh_tokens')) {
      expect(await count(table), table).toBe(0);
    }
    expect(files(t.storage)).toEqual([]);

    await fullChild(auth);
    expect(files(t.storage)).toHaveLength(3);
    await t.http().delete('/api/v1/users/me').set(auth).send({ password: PASSWORD }).expect(204);
    for (const table of USER_TABLES) expect(await count(table), table).toBe(0);
    expect(files(t.storage)).toEqual([]);
  }, 90_000);
});
