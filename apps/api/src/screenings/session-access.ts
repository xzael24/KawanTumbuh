import type { EntityManager } from 'typeorm';
import { AppError } from '../common/app-error.js';
import { SessionStatus } from '../common/enums.js';
import { ScreeningSession } from './entities/screening-session.entity.js';

/** Sama untuk sesi hangus, dihapus, tidak ada, atau milik akun lain, supaya tidak bocor. */
export const sessionExpired = () =>
  new AppError(410, 'SESSION_EXPIRED', 'Sesi skrining terputus, silakan mulai dari awal');

export const sessionNotFound = () => new AppError(404, 'NOT_FOUND', 'Sesi skrining tidak ditemukan');

export const isExpired = (session: ScreeningSession): boolean =>
  session.status === SessionStatus.IN_PROGRESS && session.expiresAt.getTime() <= Date.now();

/** Mengunci baris sesi untuk endpoint yang menulis. Harus di dalam transaksi. */
export async function lockSession(manager: EntityManager, userId: string, id: string): Promise<ScreeningSession> {
  const session = await manager
    .getRepository(ScreeningSession)
    .findOne({ where: { id, userId }, lock: { mode: 'pessimistic_write' } });
  if (!session || isExpired(session)) throw sessionExpired();
  return session;
}
