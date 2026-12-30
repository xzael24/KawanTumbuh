import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, LessThan, Repository } from 'typeorm';
import { childNotFound } from '../children/children.service.js';
import { Child } from '../children/entities/child.entity.js';
import { AppError } from '../common/app-error.js';
import { MediaKind, ModuleStatus, ModuleType, SessionKind, SessionStatus } from '../common/enums.js';
import { jakartaDate } from '../common/time.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { storageKeys, StorageService } from '../media/storage.service.js';
import { QuestionnaireItem } from '../questionnaire/entities/questionnaire-item.entity.js';
import { ageInMonths, levelForAge } from '../scoring/age.js';
import { SESSION_TTL_MS } from '../scoring/constants.js';
import { TreatmentAttempt } from '../treatments/entities/treatment-attempt.entity.js';
import { TreatmentSession } from '../treatments/entities/treatment-session.entity.js';
import { allProgramsCompleted, firstCompletions } from '../treatments/progress.js';
import type { CreateScreeningDto } from './dto/screening.dto.js';
import { ScreeningItem } from './entities/screening-item.entity.js';
import { ScreeningModule } from './entities/screening-module.entity.js';
import { ScreeningSession } from './entities/screening-session.entity.js';
import { isExpired, lockSession, sessionNotFound } from './session-access.js';
import { buildStimulus } from './stimulus.js';
import { sessionView } from './views.js';

const MODULE_ORDER = [ModuleType.DYSCALCULIA, ModuleType.DYSLEXIA, ModuleType.DYSGRAPHIA];

@Injectable()
export class ScreeningsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(ScreeningSession) private readonly sessions: Repository<ScreeningSession>,
    @InjectRepository(ScreeningModule) private readonly modules: Repository<ScreeningModule>,
    @InjectRepository(MediaAsset) private readonly media: Repository<MediaAsset>,
    private readonly storage: StorageService,
  ) {}

  async create(userId: string, childId: string, dto: CreateScreeningDto) {
    if (dto.consent !== true) {
      throw new AppError(400, 'CONSENT_REQUIRED', 'Persetujuan orang tua wajib diberikan');
    }
    const replaced: ScreeningSession[] = [];
    const audioKeys: string[] = [];

    const view = await this.dataSource.transaction(async (manager) => {
      // Kunci baris anak supaya dua "Mulai" bersamaan tidak membuat dua sesi.
      const child = await manager
        .getRepository(Child)
        .findOne({ where: { id: childId, userId }, lock: { mode: 'pessimistic_write' } });
      if (!child) throw childNotFound();

      const sessions = manager.getRepository(ScreeningSession);
      const modules = manager.getRepository(ScreeningModule);
      const same = await sessions.findOne({ where: { userId, clientRequestId: dto.clientRequestId } });
      if (same && !isExpired(same)) {
        if (same.childId !== childId) throw new AppError(409, 'CONFLICT', 'clientRequestId sudah dipakai');
        return sessionView(same, await modules.find({ where: { sessionId: same.id } }));
      }

      if (!child.dateOfBirth) {
        throw new AppError(422, 'CHILD_PROFILE_INCOMPLETE', 'Lengkapi profil anak terlebih dahulu');
      }
      const ageMonths = ageInMonths(child.dateOfBirth, jakartaDate());
      const level = levelForAge(ageMonths);
      if (level === null) throw new AppError(422, 'CHILD_OUT_OF_RANGE', 'Umur anak harus 6 sampai 13 tahun');

      const history = await sessions.find({ where: { childId } });
      const completed = history.some((s) => s.status === SessionStatus.COMPLETED);
      let kind = completed ? SessionKind.RESCREEN : SessionKind.INITIAL;
      if (dto.kind === SessionKind.EVALUATION) {
        const attempts = await manager.getRepository(TreatmentAttempt).find({ where: { childId } });
        const treatmentSessions = await manager.getRepository(TreatmentSession).find();
        if (!allProgramsCompleted(firstCompletions(attempts, treatmentSessions))) {
          throw new AppError(422, 'EVALUATION_LOCKED', 'Selesaikan semua treatment terlebih dahulu');
        }
        kind = SessionKind.EVALUATION;
      }

      // Satu sesi berjalan per anak: sesi lama yang belum selesai dihapus.
      for (const old of history.filter((s) => s.status === SessionStatus.IN_PROGRESS)) {
        audioKeys.push(...(await this.audioKeys(old.id, manager)));
        await sessions.delete({ id: old.id });
        replaced.push(old);
      }

      const bank = await manager.getRepository(ScreeningItem).find({ where: { isActive: true } });
      const items = await manager.getRepository(QuestionnaireItem).find({ where: { isActive: true } });
      if (items.length === 0) throw new Error('Bank kuesioner kosong');

      const now = new Date();
      const session = await sessions.save(
        sessions.create({
          userId,
          childId,
          kind,
          status: SessionStatus.IN_PROGRESS,
          consentAt: now,
          childAgeMonths: ageMonths,
          level,
          questionnaireVersion: Math.max(...items.map((item) => item.version)),
          clientRequestId: dto.clientRequestId,
          stimulus: buildStimulus(bank, level, history),
          report: null,
          startedAt: now,
          expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
          completedAt: null,
        }),
      );
      const rows = await modules.save(
        MODULE_ORDER.map((type, i) =>
          modules.create({
            sessionId: session.id,
            type,
            sortOrder: i + 1,
            status: ModuleStatus.PENDING,
            attempts: 0,
            testScore: null,
            questionnaireScore: null,
            finalScore: null,
            riskStatus: null,
            triggeredCount: null,
            indicatorTotal: null,
            confidence: null,
            metrics: null,
            indications: null,
            notes: null,
            engineVersion: null,
          }),
        ),
      );
      return sessionView(session, rows);
    });

    await this.removeFiles(replaced, audioKeys);
    return view;
  }

  async get(userId: string, id: string) {
    const session = await this.sessions.findOne({ where: { id, userId } });
    if (!session || isExpired(session)) throw sessionNotFound();
    return sessionView(session, await this.modules.find({ where: { sessionId: id } }));
  }

  async cancel(userId: string, id: string): Promise<{ success: boolean }> {
    const audioKeys: string[] = [];
    const session = await this.dataSource.transaction(async (manager) => {
      const found = await lockSession(manager, userId, id);
      if (found.status === SessionStatus.COMPLETED) {
        throw new AppError(409, 'CONFLICT', 'Sesi sudah selesai dan tidak bisa dibatalkan');
      }
      audioKeys.push(...(await this.audioKeys(id, manager)));
      await manager.getRepository(ScreeningSession).delete({ id });
      return found;
    });
    await this.removeFiles([session], audioKeys);
    return { success: true };
  }

  /** Hapus sesi hangus beserta filenya. */
  async purgeExpired(): Promise<number> {
    const expired = await this.sessions.find({
      where: { status: SessionStatus.IN_PROGRESS, expiresAt: LessThan(new Date()) },
    });
    let removed = 0;
    for (const session of expired) {
      const audioKeys = await this.audioKeys(session.id);
      const deleted = await this.dataSource.transaction(async (manager) => {
        const sessions = manager.getRepository(ScreeningSession);
        // Dikunci dan dicek ulang: complete yang sedang berjalan bisa lebih dulu.
        const current = await sessions.findOne({ where: { id: session.id }, lock: { mode: 'pessimistic_write' } });
        if (!current || !isExpired(current)) return false;
        await sessions.delete({ id: session.id });
        return true;
      });
      if (deleted) {
        await this.removeFiles([session], audioKeys);
        removed++;
      }
    }
    return removed;
  }

  /** Di dalam transaksi wajib memakai manager-nya: koneksi kedua dari pool bisa membuat semua request saling menunggu. */
  private async audioKeys(sessionId: string, manager?: EntityManager): Promise<string[]> {
    const modules = await (manager?.getRepository(ScreeningModule) ?? this.modules).find({ where: { sessionId } });
    const assets = await (manager?.getRepository(MediaAsset) ?? this.media).find({
      where: { moduleId: In(modules.map((module) => module.id)), kind: MediaKind.AUDIO },
    });
    return assets.map((asset) => asset.storageKey);
  }

  /** Dipanggil setelah transaksi berhasil; file yang tertinggal dibersihkan job berkala. */
  private async removeFiles(sessions: ScreeningSession[], audioKeys: string[]): Promise<void> {
    const keys = [...audioKeys, ...sessions.map((s) => storageKeys.sessionDir(s.childId, s.id))];
    for (const key of keys) await this.storage.delete(key).catch(() => undefined);
  }
}
