import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, EntityTarget, In, Repository } from 'typeorm';
import { childNotFound } from '../children/children.service.js';
import { Child } from '../children/entities/child.entity.js';
import { AppError } from '../common/app-error.js';
import { createHashHex } from '../common/crypto.util.js';
import { MediaKind, MediaStatus, ModuleType, RiskStatus, SessionStatus } from '../common/enums.js';
import type { PaginationDto } from '../common/pagination.dto.js';
import { jakartaDate } from '../common/time.js';
import type { UploadedBinary } from '../common/upload.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { normalizeImage, type StoredImage } from '../media/image.js';
import { storageKeys, StorageService } from '../media/storage.service.js';
import { latestCompleted } from '../reports/reports.service.js';
import { ageInMonths, levelForAge, MIN_AGE_MONTHS } from '../scoring/age.js';
import { round2 } from '../scoring/score.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import type { CompleteSessionDto } from './dto/treatment.dto.js';
import { TreatmentAttempt } from './entities/treatment-attempt.entity.js';
import { TreatmentProgram } from './entities/treatment-program.entity.js';
import { TreatmentQuestion } from './entities/treatment-question.entity.js';
import { TreatmentSession } from './entities/treatment-session.entity.js';
import { allProgramsCompleted, firstCompletions, SESSIONS_PER_PROGRAM } from './progress.js';
import { sessionState, sortByPriority, stars } from './rules.js';

const REPEAT_BELOW = 60;
const WRITING_TYPES = ['TRC', 'TYP'];

const percent = (completed: number, total: number) => Math.round((completed / total) * 100);
const programStatus = (completed: number) =>
  completed === 0 ? 'not_started' : completed >= SESSIONS_PER_PROGRAM ? 'completed' : 'in_progress';

const lockedError = (reason: string, availableAt: Date | null) =>
  new AppError(
    409,
    'TREATMENT_LOCKED',
    reason === 'next_day'
      ? 'Sesi berikutnya bisa dikerjakan besok'
      : 'Selesaikan sesi sebelumnya terlebih dahulu',
    { reason, availableAt: availableAt?.toISOString() ?? null },
  );

interface Context {
  child: Child;
  latest: ScreeningSession;
  sessions: TreatmentSession[];
  attempts: TreatmentAttempt[];
  done: Map<ModuleType, Map<number, Date>>;
}

@Injectable()
export class TreatmentsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(ScreeningSession) private readonly screenings: Repository<ScreeningSession>,
    @InjectRepository(TreatmentProgram) private readonly programs: Repository<TreatmentProgram>,
    @InjectRepository(TreatmentSession) private readonly treatmentSessions: Repository<TreatmentSession>,
    @InjectRepository(TreatmentAttempt) private readonly attempts: Repository<TreatmentAttempt>,
    @InjectRepository(TreatmentQuestion) private readonly questions: Repository<TreatmentQuestion>,
    @InjectRepository(MediaAsset) private readonly media: Repository<MediaAsset>,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  private get dailyLock(): boolean {
    return this.config.get<string>('TREATMENT_DAILY_LOCK') !== 'false';
  }

  /** Semua endpoint treatment: anak harus milik akun ini dan sudah punya skrining selesai. */
  private async context(userId: string, childId: string, manager?: EntityManager): Promise<Context> {
    // Di dalam transaksi wajib memakai manager-nya: koneksi kedua dari pool bisa membuat semua request saling menunggu.
    const repo = <T extends object>(entity: EntityTarget<T>, fallback: Repository<T>) =>
      manager?.getRepository(entity) ?? fallback;
    const child = await repo(Child, this.children).findOne({ where: { id: childId, userId } });
    if (!child) throw childNotFound();
    const latest = latestCompleted(
      await repo(ScreeningSession, this.screenings).find({ where: { childId, status: SessionStatus.COMPLETED } }),
    );
    if (!latest) throw new AppError(409, 'SCREENING_REQUIRED', 'Selesaikan skrining terlebih dahulu');
    const sessions = await repo(TreatmentSession, this.treatmentSessions).find();
    const attempts = await repo(TreatmentAttempt, this.attempts).find({ where: { childId } });
    return { child, latest, sessions, attempts, done: firstCompletions(attempts, sessions) };
  }

  /** Level dikunci dari attempt pertama di program itu, jadi tidak berubah saat ulang tahun. */
  private level(ctx: Context, type: ModuleType): number {
    const first = [...ctx.attempts]
      .sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime())
      .map((attempt) => ctx.sessions.find((s) => s.id === attempt.treatmentSessionId))
      .find((session) => session?.programType === type);
    if (first) return first.level;
    const months = ageInMonths(ctx.child.dateOfBirth, jakartaDate());
    return levelForAge(months) ?? (months < MIN_AGE_MONTHS ? 1 : 3);
  }

  private sessionsOf(ctx: Context, type: ModuleType): TreatmentSession[] {
    const level = this.level(ctx, type);
    return ctx.sessions
      .filter((s) => s.programType === type && s.level === level)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  private find(ctx: Context, type: ModuleType, order: number): TreatmentSession {
    const session = this.sessionsOf(ctx, type).find((s) => s.sortOrder === order);
    if (!session) throw new AppError(404, 'NOT_FOUND', 'Sesi treatment tidak ditemukan');
    return session;
  }

  private assertOpen(ctx: Context, type: ModuleType, order: number): void {
    const state = sessionState(order, ctx.done.get(type)!, this.dailyLock, new Date());
    if (state.status === 'locked') throw lockedError(state.reason, state.availableAt);
  }

  private progressOf(done: Map<number, Date>) {
    return {
      completed: done.size,
      total: SESSIONS_PER_PROGRAM,
      percent: percent(done.size, SESSIONS_PER_PROGRAM),
      status: programStatus(done.size),
    };
  }

  async overview(userId: string, childId: string) {
    const ctx = await this.context(userId, childId);
    const titles = new Map((await this.programs.find()).map((p) => [p.type, p.title]));
    const results = sortByPriority<{ type: ModuleType; riskStatus: RiskStatus; finalScore: number; [k: string]: any }>(
      ctx.latest.report!.results,
    );
    const programs = results.map((result) => ({
      type: result.type,
      title: titles.get(result.type),
      ...this.progressOf(ctx.done.get(result.type)!),
      isPriority: result.riskStatus === RiskStatus.BERISIKO,
      label: result.label,
      finalScore: result.finalScore,
      recommendation: result.recommendation,
    }));

    const [last] = [...ctx.attempts].sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
    let lastActivity = null;
    if (last) {
      const session = ctx.sessions.find((s) => s.id === last.treatmentSessionId)!;
      const progress = this.progressOf(ctx.done.get(session.programType)!);
      lastActivity = {
        type: session.programType,
        title: titles.get(session.programType),
        sessionOrder: session.sortOrder,
        sessionTitle: session.title,
        completedAt: last.completedAt,
        score: last.score,
        stars: last.stars,
        completed: progress.completed,
        total: progress.total,
        percent: progress.percent,
      };
    }

    const completed = programs.reduce((sum, p) => sum + p.completed, 0);
    const total = SESSIONS_PER_PROGRAM * programs.length;
    return {
      hasScreening: true,
      programs,
      lastActivity,
      overall: { completed, total, percent: percent(completed, total) },
    };
  }

  async detail(userId: string, childId: string, type: ModuleType) {
    const ctx = await this.context(userId, childId);
    const done = ctx.done.get(type)!;
    const program = await this.programs.findOne({ where: { type } });
    const now = new Date();
    return {
      program: { type, title: program?.title, level: this.level(ctx, type), ...this.progressOf(done) },
      sessions: this.sessionsOf(ctx, type).map((session) => {
        const state = sessionState(session.sortOrder, done, this.dailyLock, now);
        const own = ctx.attempts.filter((a) => a.treatmentSessionId === session.id && a.stars !== null);
        return {
          order: session.sortOrder,
          title: session.title,
          questionCount: session.questionCount,
          status: state.status,
          // Bintang yang tampil adalah yang terbaik.
          stars: own.length ? Math.max(...own.map((a) => a.stars!)) : null,
          availableAt: state.availableAt,
        };
      }),
      evaluationAvailable: allProgramsCompleted(ctx.done),
    };
  }

  async content(userId: string, childId: string, type: ModuleType, order: number, wanted?: string) {
    const ctx = await this.context(userId, childId);
    const session = this.find(ctx, type, order);
    this.assertOpen(ctx, type, order);

    const bank = await this.questions.find({ where: { treatmentSessionId: session.id, isActive: true } });
    const chosen = wanted ?? bank.map((q) => q.package).sort()[0] ?? null;
    return {
      order,
      level: session.level,
      title: session.title,
      package: chosen,
      hasWorksheet:
        type === ModuleType.DYSGRAPHIA && (await this.storage.exists(storageKeys.worksheet(session.level, order))),
      questions: bank
        .filter((q) => q.package === chosen)
        .sort((a, b) => a.questionNo - b.questionNo)
        .map((q) => ({
          no: q.questionNo,
          type: q.questionType,
          display:
            type === ModuleType.DYSGRAPHIA || WRITING_TYPES.includes(q.questionType) ? 'menulis' : 'pilihan',
          promptText: q.promptText,
          promptAudio: q.promptAudio,
          promptImage: q.promptImage,
          options: q.options,
          answer: q.answer,
          timeLimitSec: q.timeLimitSec,
          hint: q.hint,
          config: q.config,
        })),
    };
  }

  async worksheet(userId: string, childId: string, order: number): Promise<Buffer> {
    const ctx = await this.context(userId, childId);
    const session = this.find(ctx, ModuleType.DYSGRAPHIA, order);
    this.assertOpen(ctx, ModuleType.DYSGRAPHIA, order);
    return this.storage.get(storageKeys.worksheet(session.level, order)).catch(() => {
      throw new AppError(404, 'WORKSHEET_NOT_FOUND', 'Lembar latihan belum tersedia');
    });
  }

  async complete(
    userId: string,
    childId: string,
    type: ModuleType,
    order: number,
    dto: CompleteSessionDto,
    file?: UploadedBinary,
  ) {
    const writing = type === ModuleType.DYSGRAPHIA;
    let photo: StoredImage | null = null;
    let score: number | null = null;
    if (writing) {
      if (!file) throw new AppError(422, 'IMAGE_REQUIRED', 'Foto tulisan wajib diunggah');
      photo = await normalizeImage(file.buffer);
    } else {
      const { correct, total } = dto;
      if (correct === undefined || total === undefined || correct > total) {
        throw new AppError(400, 'VALIDATION_ERROR', 'correct dan total wajib diisi dengan 0 ≤ correct ≤ total');
      }
      score = round2((correct / total) * 100);
    }

    let written: string | null = null;
    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        // Kunci baris anak supaya kiriman ganda bersamaan tidak tercatat dua kali.
        const child = await manager
          .getRepository(Child)
          .findOne({ where: { id: childId, userId }, lock: { mode: 'pessimistic_write' } });
        if (!child) throw childNotFound();

        const ctx = await this.context(userId, childId, manager);
        const session = this.find(ctx, type, order);
        const attempts = manager.getRepository(TreatmentAttempt);
        const assets = manager.getRepository(MediaAsset);
        const startedAt = new Date(dto.startedAt);

        const existing = await attempts.findOne({
          where: { childId, treatmentSessionId: session.id, startedAt },
        });
        if (existing) {
          const asset = await assets.findOne({ where: { treatmentAttemptId: existing.id } });
          return { attempt: existing, mediaId: asset?.id ?? null };
        }
        this.assertOpen(ctx, type, order);

        const attempt = await attempts.save(
          attempts.create({
            id: randomUUID(),
            childId,
            treatmentSessionId: session.id,
            package: dto.package ?? null,
            startedAt,
            completedAt: new Date(),
            durationSec: dto.durationSec,
            correct: writing ? null : dto.correct!,
            total: writing ? null : dto.total!,
            score,
            stars: score === null ? null : stars(score),
          }),
        );
        if (!photo) return { attempt, mediaId: null };

        const key = storageKeys.treatmentPhoto(childId, attempt.id);
        await this.storage.put(key, photo.data);
        written = key;
        const asset = await assets.save(
          assets.create({
            id: randomUUID(),
            moduleId: null,
            treatmentAttemptId: attempt.id,
            childId,
            kind: MediaKind.TREATMENT_IMAGE,
            status: MediaStatus.ACTIVE,
            storageKey: key,
            mimeType: 'image/jpeg',
            sizeBytes: photo.data.length,
            sha256: createHashHex(photo.data),
            width: photo.width,
            height: photo.height,
          }),
        );
        return { attempt, mediaId: asset.id };
      });
      // Transaksi sudah tersimpan: gangguan setelah titik ini tidak boleh menghapus fotonya.
      written = null;

      const ctx = await this.context(userId, childId);
      const { attempt } = saved;
      const progress = this.progressOf(ctx.done.get(type)!);
      return {
        attempt: {
          id: attempt.id,
          sessionOrder: order,
          package: attempt.package,
          startedAt: attempt.startedAt,
          completedAt: attempt.completedAt,
          durationSec: attempt.durationSec,
          correct: attempt.correct,
          total: attempt.total,
          score: attempt.score,
          stars: attempt.stars,
        },
        program: { type, ...progress },
        needsRepeat: order === SESSIONS_PER_PROGRAM && attempt.score !== null && attempt.score < REPEAT_BELOW,
        mediaId: saved.mediaId,
      };
    } catch (error) {
      if (written) await this.storage.delete(written);
      throw error;
    }
  }

  private async historyItems(ctx: Context, attempts: TreatmentAttempt[]) {
    const titles = new Map((await this.programs.find()).map((p) => [p.type, p.title]));
    const assets = attempts.length
      ? await this.media.find({ where: { treatmentAttemptId: In(attempts.map((a) => a.id)) } })
      : [];
    return attempts.map((attempt) => {
      const session = ctx.sessions.find((s) => s.id === attempt.treatmentSessionId)!;
      return {
        type: session.programType,
        title: titles.get(session.programType),
        sessionOrder: session.sortOrder,
        sessionTitle: session.title,
        completedAt: attempt.completedAt,
        durationSec: attempt.durationSec,
        correct: attempt.correct,
        total: attempt.total,
        score: attempt.score,
        stars: attempt.stars,
        mediaId: assets.find((a) => a.treatmentAttemptId === attempt.id)?.id ?? null,
      };
    });
  }

  private newestFirst(ctx: Context): TreatmentAttempt[] {
    return [...ctx.attempts].sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
  }

  async programHistory(userId: string, childId: string, type: ModuleType) {
    const ctx = await this.context(userId, childId);
    const attempts = this.newestFirst(ctx).filter(
      (a) => ctx.sessions.find((s) => s.id === a.treatmentSessionId)?.programType === type,
    );
    return { items: await this.historyItems(ctx, attempts), total: attempts.length };
  }

  async history(userId: string, childId: string, query: PaginationDto) {
    const ctx = await this.context(userId, childId);
    const start = (query.page - 1) * query.limit;
    const page = this.newestFirst(ctx).slice(start, start + query.limit);
    return { items: await this.historyItems(ctx, page), total: ctx.attempts.length };
  }
}
