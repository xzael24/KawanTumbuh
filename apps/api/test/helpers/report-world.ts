import { recommendations } from '../../src/database/seeds/recommendations.js';
import { MediaAsset } from '../../src/media/entities/media-asset.entity.js';
import { QuestionnaireAnswer } from '../../src/questionnaire/entities/questionnaire-answer.entity.js';
import { Recommendation } from '../../src/reports/entities/recommendation.entity.js';
import { ReportsService } from '../../src/reports/reports.service.js';
import { fakeDataSource } from './fake-data-source.js';
import { memoryRepo } from './memory-repo.js';
import { screeningWorld } from './screening-world.js';
import { Child } from '../../src/children/entities/child.entity.js';
import { QuestionnaireItem } from '../../src/questionnaire/entities/questionnaire-item.entity.js';
import { ScreeningModule } from '../../src/screenings/entities/screening-module.entity.js';
import { ScreeningSession } from '../../src/screenings/entities/screening-session.entity.js';
import { TreatmentAttempt } from '../../src/treatments/entities/treatment-attempt.entity.js';
import { ModuleStatus, ModuleType } from '../../src/common/enums.js';

export async function reportWorld() {
  const w = await screeningWorld();
  const answers = memoryRepo<QuestionnaireAnswer>();
  const recommendationRepo = memoryRepo<Recommendation>(recommendations.map((r) => ({ ...r }) as never));
  const dataSource = fakeDataSource([
    [Child, w.children],
    [ScreeningSession, w.sessions],
    [ScreeningModule, w.modules],
    [QuestionnaireItem, w.questionnaire],
    [QuestionnaireAnswer, answers],
    [Recommendation, recommendationRepo],
    [MediaAsset, w.media],
    [TreatmentAttempt, w.attempts],
  ]);
  const reports = new ReportsService(
    dataSource as never,
    w.sessions as never,
    w.modules as never,
    w.children as never,
    w.media as never,
    w.storage,
  );
  let sessions = 0;
  return {
    ...w,
    reports,
    answers,
    /** Sesi dengan ketiga modul sudah dinilai. */
    async scoredSession(scores: Record<ModuleType, number>, kind?: 'evaluation') {
      sessions++;
      const view = await w.start(`00000000-0000-4000-8000-${String(sessions).padStart(12, '0')}`);
      for (const module of w.modules.rows.filter((m) => m.sessionId === view.id)) {
        Object.assign(module, { status: ModuleStatus.SCORED, testScore: scores[module.type] });
      }
      if (kind) w.sessions.rows.find((s) => s.id === view.id)!.kind = kind as never;
      return view.id;
    },
    /** `yes` = banyaknya jawaban Ya per gangguan, diambil dari soal-soal pertama kelompoknya. */
    answerSheet(yes: Partial<Record<ModuleType, number>> = {}) {
      const left = { ...yes };
      return w.questionnaire.rows
        .filter((q) => q.version === 1)
        .map((q) => {
          const answer = (left[q.moduleType] ?? 0) > 0;
          if (answer) left[q.moduleType]!--;
          return { itemNo: q.itemNo, answer };
        });
    },
  };
}
