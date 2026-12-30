/** Seluruh service skrining di atas repository memori, storage asli di folder sementara, dan AI tiruan. */
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vi } from 'vitest';
import { Child, Gender } from '../../src/children/entities/child.entity.js';
import { screeningItems } from '../../src/database/seeds/screening-items.js';
import { questionnaireItems } from '../../src/database/seeds/questionnaire-items.js';
import { StorageService } from '../../src/media/storage.service.js';
import { MediaAsset } from '../../src/media/entities/media-asset.entity.js';
import { QuestionnaireItem } from '../../src/questionnaire/entities/questionnaire-item.entity.js';
import { DyscalculiaTrial } from '../../src/screenings/entities/dyscalculia-trial.entity.js';
import { ScreeningItem } from '../../src/screenings/entities/screening-item.entity.js';
import { ScreeningModule } from '../../src/screenings/entities/screening-module.entity.js';
import { ScreeningSession } from '../../src/screenings/entities/screening-session.entity.js';
import { ModulesService } from '../../src/screenings/modules.service.js';
import { ScreeningsService } from '../../src/screenings/screenings.service.js';
import { TreatmentAttempt } from '../../src/treatments/entities/treatment-attempt.entity.js';
import { TreatmentSession } from '../../src/treatments/entities/treatment-session.entity.js';
import { fakeDataSource } from './fake-data-source.js';
import { memoryRepo } from './memory-repo.js';

export async function screeningWorld() {
  const dir = await mkdtemp(join(tmpdir(), 'kt-screening-'));
  const storage = new StorageService({ get: () => dir } as never);
  const children = memoryRepo<Child>([
    { id: 'c1', userId: 'u1', name: 'Bima', gender: Gender.MALE, dateOfBirth: `${new Date().getFullYear() - 8}-01-01` },
  ]);
  const sessions = memoryRepo<ScreeningSession>();
  const modules = memoryRepo<ScreeningModule>();
  const trials = memoryRepo<DyscalculiaTrial>();
  const media = memoryRepo<MediaAsset>();
  const bank = memoryRepo<ScreeningItem>(screeningItems.map((item, i) => ({ ...item, id: `item-${i}`, isActive: true }) as never));
  const questionnaire = memoryRepo<QuestionnaireItem>(questionnaireItems.map((item) => ({ ...item, isActive: true }) as never));
  const attempts = memoryRepo<TreatmentAttempt>();
  const treatmentSessions = memoryRepo<TreatmentSession>();
  const dataSource = fakeDataSource([
    [Child, children],
    [ScreeningSession, sessions],
    [ScreeningModule, modules],
    [MediaAsset, media],
    [ScreeningItem, bank],
    [QuestionnaireItem, questionnaire],
    [TreatmentAttempt, attempts],
    [TreatmentSession, treatmentSessions],
  ]);
  const post = vi.fn();
  const screenings = new ScreeningsService(dataSource as never, sessions as never, modules as never, media as never, storage);
  const submit = new ModulesService(dataSource as never, modules as never, trials as never, media as never, storage, { post } as never);

  return {
    dir,
    storage,
    children,
    sessions,
    modules,
    trials,
    media,
    bank,
    questionnaire,
    attempts,
    treatmentSessions,
    dataSource,
    post,
    screenings,
    submit,
    start: (clientRequestId = '00000000-0000-4000-8000-000000000001') =>
      screenings.create('u1', 'c1', { consent: true, clientRequestId }),
    files: async () =>
      (await readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name),
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}

export const allTrials = () =>
  Array.from({ length: 10 }, (_, i) => ({ trialNo: i + 1, answer: 1, rtMs: 1500, timedOut: false }));

export const dyscalculiaReply = (problems: number) => ({
  latencyMs: 1,
  body: {
    engineVersion: 'dyscalculia-uji',
    jumlahTrial: 10,
    jumlahBermasalah: problems,
    detail: [],
    trial: Array.from({ length: 10 }, (_, i) => ({ nomor: i + 1, bermasalah: i < problems, batasMs: null })),
  },
});
