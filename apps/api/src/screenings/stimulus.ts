import { ModuleType } from '../common/enums.js';
import { AUDIO_MAX_MS, AUDIO_MIN_MS, DYSCALCULIA_TIME_LIMIT_MS } from '../scoring/constants.js';
import { pickItems, shuffle, type Random } from '../scoring/pick.js';
import type { ScreeningItem } from './entities/screening-item.entity.js';
import type { ScreeningSession } from './entities/screening-session.entity.js';

const itemIds = (stimulus: Record<string, any>): string[] => [
  ...stimulus.dyscalculia.trials.map((trial: any) => trial.itemId),
  ...stimulus.dyslexia.texts.map((text: any) => text.itemId),
  stimulus.dysgraphia.itemId,
];

/** Pilih soal untuk satu sesi dari bank aktif, dengan melihat riwayat sesi anak itu. */
export function buildStimulus(
  bank: ScreeningItem[],
  level: number,
  history: ScreeningSession[],
  random: Random = Math.random,
) {
  const ordered = [...history].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  const lastUsedAt = new Map<string, number>();
  for (const session of ordered) {
    for (const id of itemIds(session.stimulus)) lastUsedAt.set(id, session.startedAt.getTime());
  }
  const last = ordered.at(-1);
  const lastSession = new Set(last ? itemIds(last.stimulus) : []);
  const pick = (pool: ScreeningItem[], count: number) => pickItems(pool, count, lastUsedAt, lastSession, random);
  const of = (type: ModuleType) =>
    bank.filter((item) => item.moduleType === type && (item.level === null || item.level === level));

  const slots = Array.from({ length: 10 }, (_, i) =>
    pick(of(ModuleType.DYSCALCULIA).filter((item) => item.slot === i + 1), 1)[0],
  );
  // Soal menghitung tampil dulu, baru soal matematika; urutan di tiap kelompok diacak.
  const trials = [
    ...shuffle(slots.filter((item) => item.itemType === 'hitung'), random),
    ...shuffle(slots.filter((item) => item.itemType === 'operasi'), random),
  ];
  const sentence = pick(of(ModuleType.DYSGRAPHIA), 1)[0];

  return {
    dyscalculia: {
      timeLimitMs: DYSCALCULIA_TIME_LIMIT_MS,
      trials: trials.map((item, i) => ({
        trialNo: i + 1,
        itemId: item.id,
        type: item.itemType!,
        dotCount: item.dotCount,
        text: item.text,
        options: item.options!,
        correctAnswer: item.correctAnswer!,
      })),
    },
    dyslexia: {
      texts: pick(of(ModuleType.DYSLEXIA), 2).map((item, i) => ({ textNo: i + 1, itemId: item.id, text: item.text! })),
      minDurationMs: AUDIO_MIN_MS,
      maxDurationMs: AUDIO_MAX_MS,
    },
    dysgraphia: { itemId: sentence.id, copyText: sentence.text!, maxImageMb: 8 },
  };
}
