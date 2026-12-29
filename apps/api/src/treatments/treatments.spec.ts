import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkerboard } from '../../test/helpers/images.js';
import { memoryRepo } from '../../test/helpers/memory-repo.js';
import { reportWorld } from '../../test/helpers/report-world.js';
import { ArticlesService } from '../articles/articles.js';
import { Child } from '../children/entities/child.entity.js';
import { ModuleType } from '../common/enums.js';
import { articles } from '../database/seeds/articles.js';
import { treatmentPrograms } from '../database/seeds/treatment-programs.js';
import { treatmentSessions } from '../database/seeds/treatment-sessions.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { TreatmentAttempt } from './entities/treatment-attempt.entity.js';
import { TreatmentsService } from './treatments.service.js';
import { fakeDataSource } from '../../test/helpers/fake-data-source.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { TreatmentSession } from './entities/treatment-session.entity.js';

const { DYSCALCULIA, DYSLEXIA, DYSGRAPHIA } = ModuleType;

async function setup(env: Record<string, string> = {}) {
  const w = await reportWorld();
  w.treatmentSessions.rows.push(...treatmentSessions.map((s, i) => ({ ...s, id: `t-${i}` }) as never));
  const service = new TreatmentsService(
    fakeDataSource([
      [Child, w.children],
      [ScreeningSession, w.sessions],
      [TreatmentSession, w.treatmentSessions],
      [TreatmentAttempt, w.attempts],
      [MediaAsset, w.media],
    ]) as never,
    w.children as never,
    w.sessions as never,
    memoryRepo(treatmentPrograms.map((p) => ({ ...p }))) as never,
    w.treatmentSessions as never,
    w.attempts as never,
    memoryRepo() as never,
    w.media as never,
    w.storage,
    { get: (key: string) => env[key] } as never,
  );
  const screen = async (scores = { [DYSCALCULIA]: 80, [DYSLEXIA]: 100, [DYSGRAPHIA]: 40 }) => {
    const id = await w.scoredSession(scores);
    await w.reports.complete('u1', id, w.answerSheet({ [DYSCALCULIA]: 6, [DYSLEXIA]: 4 }));
  };
  const finish = (type: ModuleType, order: number, startedAt = '2027-01-05T10:00:00Z', file?: Buffer) =>
    service.complete(
      'u1',
      'c1',
      type,
      order,
      { startedAt, durationSec: 60, correct: 4, total: 5 },
      file && { buffer: file, size: file.length },
    );
  return { ...w, service, screen, finish };
}

let s: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => {
  s = await setup();
});
afterEach(async () => {
  vi.useRealTimers();
  await s.cleanup();
});

it('tanpa skrining selesai dibalas SCREENING_REQUIRED; akun lain 404', async () => {
  await expect(s.service.overview('u1', 'c1')).rejects.toMatchObject({ code: 'SCREENING_REQUIRED' });
  await s.screen();
  await expect(s.service.overview('u2', 'c1')).rejects.toMatchObject({ status: 404 });
});

it('urutan program mengikuti skrining terbaru, dengan saran dan lastActivity null', async () => {
  await s.screen();
  let view = await s.service.overview('u1', 'c1');
  expect(view.programs.map((p) => p.type)).toEqual([DYSCALCULIA, DYSLEXIA, DYSGRAPHIA]);
  expect(view.programs[0]).toMatchObject({ isPriority: true, completed: 0, status: 'not_started' });
  expect(view.programs[0].recommendation).toContain('Treatment');
  expect(view.lastActivity).toBeNull();
  expect(view.overall).toEqual({ completed: 0, total: 21, percent: 0 });

  await new Promise((resolve) => setTimeout(resolve, 5));
  await s.screen({ [DYSCALCULIA]: 0, [DYSLEXIA]: 0, [DYSGRAPHIA]: 100 });
  view = await s.service.overview('u1', 'c1');
  expect(view.programs[0].type).toBe(DYSGRAPHIA);
});

it('kunci harian, lastActivity, dan startedAt yang sama', async () => {
  await s.screen();
  vi.useFakeTimers({ now: new Date('2027-01-05T23:59:00+07:00'), toFake: ['Date'] });
  const first: any = await s.finish(DYSLEXIA, 1);
  expect(first).toMatchObject({ attempt: { score: 80, stars: 3 }, program: { completed: 1 }, needsRepeat: false });
  await expect(s.finish(DYSLEXIA, 2, '2027-01-05T11:00:00Z')).rejects.toMatchObject({
    code: 'TREATMENT_LOCKED',
    details: { reason: 'next_day', availableAt: '2027-01-05T17:00:00.000Z' },
  });
  await expect(s.finish(DYSCALCULIA, 1)).resolves.toBeDefined();
  await s.finish(DYSLEXIA, 1);
  expect(s.attempts.rows).toHaveLength(2);

  vi.setSystemTime(new Date('2027-01-06T00:00:00+07:00'));
  await s.finish(DYSLEXIA, 1, '2027-01-05T17:00:00Z');
  vi.setSystemTime(new Date('2027-01-06T00:01:00+07:00'));
  await expect(s.finish(DYSLEXIA, 2, '2027-01-05T17:01:00Z')).resolves.toBeDefined();
  const view = await s.service.overview('u1', 'c1');
  expect(view.lastActivity).toMatchObject({ type: DYSLEXIA, sessionOrder: 2, completed: 2 });
  expect((await s.service.history('u1', 'c1', { page: 1, limit: 2 })).total).toBe(4);
});

it('TREATMENT_DAILY_LOCK=false: evaluasi terbuka setelah 7 sesi ketiga program', async () => {
  await s.cleanup();
  s = await setup({ TREATMENT_DAILY_LOCK: 'false' });
  await s.screen();
  const photo = await checkerboard(20, 230);
  for (const type of [DYSCALCULIA, DYSLEXIA, DYSGRAPHIA]) {
    for (let order = 1; order <= 7; order++) {
      expect((await s.service.detail('u1', 'c1', type)).evaluationAvailable).toBe(false);
      await s.finish(type, order, `2027-01-0${order}T00:00:00Z`, type === DYSGRAPHIA ? photo : undefined);
    }
  }
  expect((await s.service.detail('u1', 'c1', DYSLEXIA)).evaluationAvailable).toBe(true);
});

it('isi sesi kosong bila bank belum terisi; lembar belum tersedia', async () => {
  await s.screen();
  await expect(s.service.content('u1', 'c1', DYSGRAPHIA, 1)).resolves.toMatchObject({
    questions: [],
    hasWorksheet: false,
    package: null,
  });
  await expect(s.service.worksheet('u1', 'c1', 1)).rejects.toMatchObject({ code: 'WORKSHEET_NOT_FOUND' });
  await expect(s.service.content('u1', 'c1', DYSGRAPHIA, 2)).rejects.toMatchObject({ code: 'TREATMENT_LOCKED' });
});

it('foto treatment wajib; kiriman ulang tidak menyimpan foto kedua', async () => {
  await s.screen();
  await expect(s.finish(DYSGRAPHIA, 1)).rejects.toMatchObject({ code: 'IMAGE_REQUIRED' });
  expect(s.attempts.rows).toHaveLength(0);
  const photo = await checkerboard(20, 230);
  const first = await s.finish(DYSGRAPHIA, 1, undefined, photo);
  const second = await s.finish(DYSGRAPHIA, 1, undefined, photo);
  expect(second.mediaId).toBe(first.mediaId);
  expect(first.attempt).toMatchObject({ score: null, stars: null });
  expect(await s.files()).toHaveLength(1);
  await expect(s.reports.photo('u2', first.mediaId!)).rejects.toMatchObject({ status: 404 });
});

describe('artikel', () => {
  const service = new ArticlesService(
    memoryRepo(articles.map((a) => ({ ...a, publishedAt: new Date(a.publishedAt) }))) as never,
  );

  it('filter kategori, cari, dan detail', async () => {
    expect((await service.list({ page: 1, limit: 20, category: 'semua' })).total).toBe(12);
    expect((await service.list({ page: 1, limit: 20, category: 'disgrafia' as never })).total).toBe(3);
    expect((await service.list({ page: 1, limit: 20, q: 'MOTORIK' })).items[0].slug).toBe('perkembangan-motorik-anak');
    await expect(service.detail('tidak-ada')).rejects.toMatchObject({ code: 'ARTICLE_NOT_FOUND' });
    await expect(service.detail('mengenal-disleksia')).resolves.toMatchObject({ tips: [] });
  });
});
