import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { reportWorld } from '../../test/helpers/report-world.js';
import { ModuleStatus, ModuleType } from '../common/enums.js';
import { recommendations } from '../database/seeds/recommendations.js';

const { DYSCALCULIA, DYSLEXIA, DYSGRAPHIA } = ModuleType;
const scores = { [DYSCALCULIA]: 80, [DYSLEXIA]: 35, [DYSGRAPHIA]: 31 };

let w: Awaited<ReturnType<typeof reportWorld>>;
beforeEach(async () => {
  w = await reportWorld();
});
afterEach(() => w.cleanup());

const sheet = () => w.answerSheet({ [DYSLEXIA]: 3, [DYSGRAPHIA]: 2, [DYSCALCULIA]: 4 });

describe('complete', () => {
  it('menyusun laporan dengan nilai, label, dan saran sesuai label', async () => {
    const id = await w.scoredSession(scores);
    const report: any = await w.reports.complete('u1', id, sheet());
    expect(report.results.map((r: any) => [r.type, r.finalScore, r.label])).toEqual([
      ['dyslexia', 31, 'Potensi Rendah'],
      ['dyscalculia', 76, 'Berisiko'],
      ['dysgraphia', 30, 'Potensi Rendah'],
    ]);
    for (const result of report.results) {
      expect(result.recommendation).toBe(
        recommendations.find((r) => r.moduleType === result.type && r.riskStatus === result.riskStatus)!.text,
      );
    }
    expect(report.questionnaire).toMatchObject({ yesCount: 9, total: 26 });
    expect(report.comparison).toBeNull();
    expect(w.answers.rows).toHaveLength(26);
  });

  it('dikirim dua kali menghasilkan satu laporan', async () => {
    const id = await w.scoredSession(scores);
    const first = await w.reports.complete('u1', id, sheet());
    await expect(w.reports.complete('u1', id, w.answerSheet())).resolves.toEqual(first);
    expect(w.answers.rows).toHaveLength(26);
  });

  it('jawaban kurang atau modul belum selesai tidak menyimpan apa pun', async () => {
    const id = await w.scoredSession(scores);
    await expect(w.reports.complete('u1', id, sheet().slice(1))).rejects.toMatchObject({
      code: 'QUESTIONNAIRE_INCOMPLETE',
    });
    w.modules.rows[0].status = ModuleStatus.PENDING;
    await expect(w.reports.complete('u1', id, sheet())).rejects.toMatchObject({ code: 'MODULES_INCOMPLETE' });
    expect(w.answers.rows).toHaveLength(0);
    await expect(w.reports.report('u1', id)).rejects.toMatchObject({ status: 404 });
  });

  it('akun lain: complete 410, laporan dan riwayat 404', async () => {
    const id = await w.scoredSession(scores);
    await expect(w.reports.complete('u2', id, sheet())).rejects.toMatchObject({ status: 410 });
    await w.reports.complete('u1', id, sheet());
    await expect(w.reports.report('u2', id)).rejects.toMatchObject({ status: 404 });
    await expect(w.reports.history('u2', 'c1', { page: 1, limit: 20 })).rejects.toMatchObject({ status: 404 });
  });
});

it('riwayat hanya sesi selesai, progress terlama dulu, evaluasi punya pembanding', async () => {
  const first = await w.scoredSession(scores);
  await w.reports.complete('u1', first, sheet());
  await w.attempts.save({ childId: 'c1', startedAt: new Date(Date.now() + 1), completedAt: new Date() } as never);
  await new Promise((resolve) => setTimeout(resolve, 5));
  const second = await w.scoredSession({ ...scores, [DYSCALCULIA]: 20 }, 'evaluation');
  expect((await w.reports.history('u1', 'c1', { page: 1, limit: 20 })).total).toBe(1);
  const report: any = await w.reports.complete('u1', second, sheet());
  expect(report.comparison[1]).toEqual({
    type: 'dyscalculia',
    beforeScore: 76,
    beforeLabel: 'Berisiko',
    afterScore: 34,
    afterLabel: 'Potensi Rendah',
  });
  const progress = await w.reports.progress('u1', 'c1', DYSCALCULIA);
  expect(progress.points.map((p) => p.score)).toEqual([76, 34]);
});

it('foto hanya untuk pemilik; rekaman tidak bisa diunduh', async () => {
  await w.storage.put('children/c1/x.jpg', Buffer.from('foto'));
  await w.media.save({ id: 'm1', childId: 'c1', kind: 'handwriting_image', status: 'active', storageKey: 'children/c1/x.jpg', mimeType: 'image/jpeg' } as never);
  await w.media.save({ id: 'm2', childId: 'c1', kind: 'audio', status: 'active', storageKey: 'children/c1/x.jpg' } as never);
  await expect(w.reports.photo('u1', 'm1')).resolves.toMatchObject({ mimeType: 'image/jpeg' });
  await expect(w.reports.photo('u2', 'm1')).rejects.toMatchObject({ status: 404 });
  await expect(w.reports.photo('u1', 'm2')).rejects.toMatchObject({ status: 404 });
});
