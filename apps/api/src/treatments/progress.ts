import { ModuleType } from '../common/enums.js';

interface SessionRef {
  id: string;
  programType: ModuleType;
  sortOrder: number;
}

/** Waktu pertama kali tiap urutan sesi selesai, per program. */
export function firstCompletions(
  attempts: { treatmentSessionId: string; completedAt: Date }[],
  sessions: SessionRef[],
): Map<ModuleType, Map<number, Date>> {
  const byId = new Map(sessions.map((session) => [session.id, session]));
  const result = new Map<ModuleType, Map<number, Date>>(Object.values(ModuleType).map((type) => [type, new Map()]));
  for (const attempt of attempts) {
    const session = byId.get(attempt.treatmentSessionId);
    if (!session) continue;
    const orders = result.get(session.programType)!;
    const current = orders.get(session.sortOrder);
    if (!current || attempt.completedAt < current) orders.set(session.sortOrder, attempt.completedAt);
  }
  return result;
}

export const SESSIONS_PER_PROGRAM = 7;

export const allProgramsCompleted = (done: Map<ModuleType, Map<number, Date>>): boolean =>
  [...done.values()].every((orders) => orders.size >= SESSIONS_PER_PROGRAM);
