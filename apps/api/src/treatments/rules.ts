import { ModuleType, RiskStatus } from '../common/enums.js';
import { nextJakartaMidnight } from '../common/time.js';

export type SessionState =
  | { status: 'completed' | 'available'; availableAt: null; reason: null }
  | { status: 'locked'; availableAt: Date | null; reason: 'previous_incomplete' | 'next_day' };

/**
 * `done` = waktu pertama tiap urutan selesai, jadi mengulang sesi lama tidak menggeser
 * jadwal sesi berikutnya.
 */
export function sessionState(order: number, done: Map<number, Date>, dailyLock: boolean, now: Date): SessionState {
  if (done.has(order)) return { status: 'completed', availableAt: null, reason: null };
  if (order > 1) {
    const previous = done.get(order - 1);
    if (!previous) return { status: 'locked', availableAt: null, reason: 'previous_incomplete' };
    const opensAt = nextJakartaMidnight(previous);
    if (dailyLock && now < opensAt) return { status: 'locked', availableAt: opensAt, reason: 'next_day' };
  }
  return { status: 'available', availableAt: null, reason: null };
}

export function stars(score: number): number {
  if (score >= 80) return 3;
  return score >= 50 ? 2 : 1;
}

const TIE_ORDER = [ModuleType.DYSCALCULIA, ModuleType.DYSLEXIA, ModuleType.DYSGRAPHIA];

/** Berisiko dulu, lalu nilai akhir tertinggi, lalu urutan tetap. */
export function sortByPriority<T extends { type: ModuleType; riskStatus: RiskStatus; finalScore: number }>(
  items: T[],
): T[] {
  const risky = (item: T) => (item.riskStatus === RiskStatus.BERISIKO ? 0 : 1);
  return [...items].sort(
    (a, b) => risky(a) - risky(b) || b.finalScore - a.finalScore || TIE_ORDER.indexOf(a.type) - TIE_ORDER.indexOf(b.type),
  );
}
