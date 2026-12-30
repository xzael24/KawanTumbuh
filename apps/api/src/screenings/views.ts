import { ModuleStatus, ModuleType, RISK_LABELS } from '../common/enums.js';
import type { ScreeningModule } from './entities/screening-module.entity.js';
import type { ScreeningSession } from './entities/screening-session.entity.js';

const PUBLIC_METRICS: Record<ModuleType, string[]> = {
  [ModuleType.DYSCALCULIA]: [
    'jumlahBenar',
    'akurasiPersen',
    'bermasalahHitung',
    'bermasalahOperasi',
    'rataRataRtMs',
    'slopeMs',
    'subitizingSlopeMs',
    'countingSlopeMs',
  ],
  [ModuleType.DYSLEXIA]: ['wer', 'cer', 'cwpm', 'pauseRatio', 'hesitationCount', 'durasiBacaDetik', 'bacaDieja'],
  [ModuleType.DYSGRAPHIA]: ['lineCount', 'skewDegrees', 'features'],
};

export const sortModules = (modules: ScreeningModule[]) => [...modules].sort((a, b) => a.sortOrder - b.sortOrder);

export const nextModule = (modules: ScreeningModule[]): ModuleType | null =>
  sortModules(modules).find((module) => module.status !== ModuleStatus.SCORED)?.type ?? null;

export function publicMetrics(module: ScreeningModule): Record<string, unknown> | null {
  if (module.testScore === null || !module.metrics) return null;
  return Object.fromEntries(
    PUBLIC_METRICS[module.type].filter((key) => key in module.metrics!).map((key) => [key, module.metrics![key]]),
  );
}

export function moduleResult(module: ScreeningModule, modules: ScreeningModule[], mediaId?: string | null) {
  return {
    type: module.type,
    status: module.status,
    testScore: module.testScore,
    questionnaireScore: module.questionnaireScore,
    finalScore: module.finalScore,
    riskStatus: module.riskStatus,
    label: module.riskStatus ? RISK_LABELS[module.riskStatus] : null,
    triggeredCount: module.triggeredCount,
    indicatorTotal: module.indicatorTotal,
    confidence: module.confidence,
    indications: module.indications ?? [],
    metrics: publicMetrics(module),
    notes: module.notes ?? [],
    engineVersion: module.engineVersion,
    ...(module.type === ModuleType.DYSGRAPHIA ? { mediaId: mediaId ?? null } : {}),
    nextModule: nextModule(modules),
  };
}

/** Jawaban benar dan id bank soal tidak pernah keluar dari server. */
export function publicStimulus(stimulus: Record<string, any>) {
  return {
    dyscalculia: {
      timeLimitMs: stimulus.dyscalculia.timeLimitMs,
      trials: stimulus.dyscalculia.trials.map(({ trialNo, type, dotCount, text, options }: any) => ({
        trialNo,
        type,
        dotCount,
        text,
        options,
      })),
    },
    dyslexia: {
      texts: stimulus.dyslexia.texts.map(({ textNo, text }: any) => ({ textNo, text })),
      minDurationMs: stimulus.dyslexia.minDurationMs,
      maxDurationMs: stimulus.dyslexia.maxDurationMs,
    },
    dysgraphia: { copyText: stimulus.dysgraphia.copyText, maxImageMb: stimulus.dysgraphia.maxImageMb },
  };
}

export function sessionView(session: ScreeningSession, modules: ScreeningModule[]) {
  return {
    id: session.id,
    status: session.status,
    kind: session.kind,
    level: session.level,
    childAgeMonths: session.childAgeMonths,
    consentAt: session.consentAt,
    expiresAt: session.expiresAt,
    completedAt: session.completedAt,
    nextModule: nextModule(modules),
    modules: sortModules(modules).map(({ type, status, testScore }) => ({ type, status, testScore })),
    stimulus: publicStimulus(session.stimulus),
  };
}
