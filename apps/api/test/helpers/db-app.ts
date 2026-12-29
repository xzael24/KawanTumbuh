/** Aplikasi penuh di atas database uji yang baru dikosongkan, dengan layanan AI tiruan. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { expect, vi } from 'vitest';
import { configureApp } from '../../src/common/configure-app.js';
import { checkerboard } from './images.js';
import { emptyDatabase, testDatabaseUrl } from './test-db.js';
import { makeWav } from './wav.js';

const analysis = {
  engineVersion: 'uji',
  kataTarget: 8,
  kataBenar: 6,
  kesalahanKata: 2,
  hurufTarget: 40,
  kesalahanHuruf: 3,
  sisipanKata: 0,
  durasiBacaDetik: 20.5,
  diamDetik: 6.25,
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
    probabilities: { potential: 20.55 },
    confidence: 80.25,
  },
};

export const PASSWORD = 'rahasia-uji-123';

export async function startDatabaseApp() {
  await emptyDatabase();
  const storage = await mkdtemp(join(tmpdir(), 'kt-db-'));
  Object.assign(process.env, {
    NODE_ENV: 'test',
    JWT_SECRET: 'rahasia-uji',
    DATABASE_URL: testDatabaseUrl,
    STORAGE_DIR: storage,
    AI_DYSGRAPHIA_URL: 'http://ai.uji',
    AI_DYSCALCULIA_URL: 'http://ai.uji',
    AI_DYSLEXIA_URL: 'http://ai.uji',
    // Nilai kosong mencegah .env pengembangan mengirim email sungguhan.
    SMTP_HOST: '',
    SMTP_USER: '',
    SMTP_PASS: '',
  });

  /** Path layanan AI yang sedang dibuat mati. */
  const down = new Set<string>();
  vi.stubGlobal('fetch', async (input: string) => {
    const path = new URL(input).pathname;
    return down.has(path) ? Response.json({}, { status: 503 }) : Response.json(AI_REPLIES[path]);
  });

  const { Test } = await import('@nestjs/testing');
  const { AppModule } = await import('../../src/app.module.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app as never);
  await app.listen(0);
  const http = () => request(app.getHttpServer());

  let counter = 0;
  const register = async () => {
    const name = `uji${++counter}`;
    const res = await http()
      .post('/api/v1/auth/register')
      .send({ username: name, email: `${name}@contoh.test`, password: PASSWORD, termsAccepted: true })
      .expect(201);
    return { Authorization: `Bearer ${res.body.accessToken}` };
  };
  type Auth = Awaited<ReturnType<typeof register>>;

  const addChild = async (auth: Auth) => {
    const res = await http()
      .post('/api/v1/children')
      .set(auth)
      .send({ name: 'Bima', gender: 'male', dateOfBirth: `${new Date().getFullYear() - 8}-01-01`, parentPin: '1234' })
      .expect(201);
    return res.body.id as string;
  };

  const startScreening = (auth: Auth, childId: string, clientRequestId: string = crypto.randomUUID()) =>
    http().post(`/api/v1/children/${childId}/screenings`).set(auth).send({ consent: true, clientRequestId });

  const dyscalculia = (auth: Auth, sessionId: string) =>
    http()
      .post(`/api/v1/screenings/${sessionId}/dyscalculia`)
      .set(auth)
      .send({ trials: Array.from({ length: 10 }, (_, i) => ({ trialNo: i + 1, answer: 1, rtMs: 900, timedOut: false })) });

  const dyslexia = (auth: Auth, sessionId: string, textNo: number) =>
    http()
      .post(`/api/v1/screenings/${sessionId}/dyslexia`)
      .set(auth)
      .field('textNo', String(textNo))
      .attach('audio', makeWav(10), 'baca.wav');

  /** Sesi dengan ketiga modul sudah dinilai, siap complete. */
  const scoredSession = async (auth: Auth, childId: string) => {
    const id = (await startScreening(auth, childId).expect(201)).body.id as string;
    await dyscalculia(auth, id).expect(200);
    await dyslexia(auth, id, 1).expect(200);
    await dyslexia(auth, id, 2).expect(200);
    await http()
      .post(`/api/v1/screenings/${id}/dysgraphia`)
      .set(auth)
      .attach('image', await checkerboard(20, 230), 'tulisan.png')
      .expect(200);
    return id;
  };

  const answers = async (auth: Auth) => {
    const bank = await http().get('/api/v1/questionnaire/items').set(auth).expect(200);
    expect(bank.body.total).toBe(26);
    return bank.body.items.map((item: { itemNo: number }) => ({ itemNo: item.itemNo, answer: item.itemNo % 2 === 0 }));
  };

  const complete = async (auth: Auth, sessionId: string) =>
    http()
      .post(`/api/v1/screenings/${sessionId}/complete`)
      .set(auth)
      .send({ answers: await answers(auth) });

  const stop = async () => {
    vi.unstubAllGlobals();
    await app.close();
    await rm(storage, { recursive: true, force: true });
  };

  return {
    app, http, storage, down, register, addChild, startScreening, dyscalculia, dyslexia,
    scoredSession, answers, complete, stop,
  };
}
