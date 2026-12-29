/**
 * Alur penuh lewat HTTP terhadap database uji sungguhan, dengan layanan AI tiruan.
 * Butuh TEST_DATABASE_URL (database khusus uji). Database itu dikosongkan, lalu aplikasi
 * menjalankan semua migrasi sendiri saat menyala.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/common/configure-app.js';
import { checkerboard } from './helpers/images.js';
import { emptyDatabase, testDatabaseUrl as url } from './helpers/test-db.js';
import { makeWav } from './helpers/wav.js';

const analysis = {
  engineVersion: 'uji',
  kataTarget: 8,
  kataBenar: 6,
  kesalahanKata: 2,
  hurufTarget: 40,
  kesalahanHuruf: 3,
  sisipanKata: 0,
  durasiBacaDetik: 20,
  diamDetik: 6,
  hesitationCount: 1,
  perluDiulang: false,
};
const AI_REPLIES: Record<string, object> = {
  '/analyze/dyscalculia': {
    engineVersion: 'uji',
    jumlahTrial: 10,
    jumlahBermasalah: 3,
    detail: [],
    trial: Array.from({ length: 10 }, (_, i) => ({ nomor: i + 1, bermasalah: i < 3, batasMs: null })),
  },
  '/analyze/audio': analysis,
  '/score/dyslexia': { engineVersion: 'uji', jumlahIndikator: 1, detail: [], bacaDieja: false },
  '/analyze/dysgraphia': {
    label: 'Low Potential',
    modelVersion: 'uji',
    probabilities: { potential: 20 },
    confidence: 80,
  },
};

describe.skipIf(!url)('alur penuh', () => {
  let app: any;
  let storage: string;

  beforeAll(async () => {
    await emptyDatabase();
    storage = await mkdtemp(join(tmpdir(), 'kt-flow-'));
    Object.assign(process.env, {
      NODE_ENV: 'test',
      JWT_SECRET: 'rahasia-uji',
      DATABASE_URL: url,
      STORAGE_DIR: storage,
      AI_DYSGRAPHIA_URL: 'http://ai.uji',
      AI_DYSCALCULIA_URL: 'http://ai.uji',
      AI_DYSLEXIA_URL: 'http://ai.uji',
      // Nilai kosong mencegah .env pengembangan mengirim email sungguhan.
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
    });
    vi.stubGlobal('fetch', async (input: string) => Response.json(AI_REPLIES[new URL(input).pathname]));
    const { Test } = await import('@nestjs/testing');
    const { AppModule } = await import('../src/app.module.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  }, 60_000);

  afterAll(async () => {
    vi.unstubAllGlobals();
    await app?.close();
    if (storage) await rm(storage, { recursive: true, force: true });
  });

  it('daftar, anak, tiga modul, kuesioner, laporan, satu sesi treatment, hapus akun', async () => {
    const http = () => request(app.getHttpServer());
    const unique = Date.now();
    const password = 'rahasia-uji-123';

    const registered = await http()
      .post('/api/v1/auth/register')
      .send({ username: `uji${unique}`, email: `uji${unique}@contoh.test`, password, termsAccepted: true })
      .expect(201);
    const auth = { Authorization: `Bearer ${registered.body.accessToken}` };

    const child = await http()
      .post('/api/v1/children')
      .set(auth)
      .send({ name: 'Bima', gender: 'male', dateOfBirth: `${new Date().getFullYear() - 8}-01-01`, parentPin: '1234' })
      .expect(201);
    const base = `/api/v1/children/${child.body.id}`;

    const session = await http()
      .post(`${base}/screenings`)
      .set(auth)
      .send({ consent: true, clientRequestId: '00000000-0000-4000-8000-000000000001' })
      .expect(201);
    const screening = `/api/v1/screenings/${session.body.id}`;

    await http()
      .post(`${screening}/dyscalculia`)
      .set(auth)
      .send({ trials: Array.from({ length: 10 }, (_, i) => ({ trialNo: i + 1, answer: 1, rtMs: 900, timedOut: false })) })
      .expect(200);
    for (const textNo of [1, 2]) {
      await http()
        .post(`${screening}/dyslexia`)
        .set(auth)
        .field('textNo', String(textNo))
        .attach('audio', makeWav(10), 'baca.wav')
        .expect(200);
    }
    await http()
      .post(`${screening}/dysgraphia`)
      .set(auth)
      .attach('image', await checkerboard(20, 230), 'tulisan.png')
      .expect(200);

    const bank = await http().get('/api/v1/questionnaire/items').set(auth).expect(200);
    const answers = bank.body.items.map((item: { itemNo: number }) => ({ itemNo: item.itemNo, answer: false }));
    // Dua kiriman bersamaan harus menghasilkan satu laporan yang sama.
    const [first, second] = await Promise.all(
      [0, 1].map(() => http().post(`${screening}/complete`).set(auth).send({ answers }).expect(200)),
    );
    expect(second.body).toEqual(first.body);
    expect(first.body.results).toHaveLength(3);
    await http().get(`${screening}/report`).set(auth).expect(200);

    const startedAt = new Date().toISOString();
    for (let i = 0; i < 2; i++) {
      await http()
        .post(`${base}/treatments/dyslexia/sessions/1/complete`)
        .set(auth)
        .send({ startedAt, durationSec: 60, correct: 4, total: 5 })
        .expect(201);
    }
    const history = await http().get(`${base}/treatment-history`).set(auth).expect(200);
    expect(history.body.total).toBe(1);

    await http().delete('/api/v1/users/me').set(auth).send({ password }).expect(204);
    await http().get(`${screening}/report`).set(auth).expect(404);
  }, 60_000);
});
