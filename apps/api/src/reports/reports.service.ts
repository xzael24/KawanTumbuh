import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { childNotFound } from '../children/children.service.js';
import { Child } from '../children/entities/child.entity.js';
import { AppError } from '../common/app-error.js';
import {
  MediaKind,
  MediaStatus,
  MODULE_TITLES,
  ModuleStatus,
  ModuleType,
  RISK_LABELS,
  SessionKind,
  SessionStatus,
} from '../common/enums.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { StorageService } from '../media/storage.service.js';
import { QuestionnaireAnswer } from '../questionnaire/entities/questionnaire-answer.entity.js';
import { QuestionnaireItem } from '../questionnaire/entities/questionnaire-item.entity.js';
import { DISCLAIMER, RULE_VERSION } from '../scoring/constants.js';
import { finalResult } from '../scoring/score.js';
import { ScreeningModule } from '../screenings/entities/screening-module.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { lockSession, sessionNotFound } from '../screenings/session-access.js';
import { publicMetrics, sortModules } from '../screenings/views.js';
import { TreatmentAttempt } from '../treatments/entities/treatment-attempt.entity.js';
import type { AnswerDto, HistoryQueryDto } from './dto/report.dto.js';
import { Recommendation } from './entities/recommendation.entity.js';

/** Sesi selesai terbaru milik satu anak. */
export const latestCompleted = (sessions: ScreeningSession[]): ScreeningSession | undefined =>
  [...sessions]
    .filter((s) => s.status === SessionStatus.COMPLETED)
    .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime())[0];

@Injectable()
export class ReportsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(ScreeningSession) private readonly sessions: Repository<ScreeningSession>,
    @InjectRepository(ScreeningModule) private readonly modules: Repository<ScreeningModule>,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(MediaAsset) private readonly media: Repository<MediaAsset>,
    private readonly storage: StorageService,
  ) {}

  /** Jawaban, nilai, label, dan laporan tersimpan bersama atau tidak sama sekali. */
  async complete(userId: string, sessionId: string, answers: AnswerDto[]) {
    const audio: MediaAsset[] = [];
    const report = await this.dataSource.transaction(async (manager) => {
      // Baris sesi terkunci: complete bersamaan menunggu lalu membaca laporan yang sudah jadi.
      const session = await lockSession(manager, userId, sessionId);
      if (session.status === SessionStatus.COMPLETED) return session.report;

      const moduleRepo = manager.getRepository(ScreeningModule);
      const modules = sortModules(await moduleRepo.find({ where: { sessionId } }));
      if (modules.length !== 3 || modules.some((m) => m.status !== ModuleStatus.SCORED)) {
        throw new AppError(422, 'MODULES_INCOMPLETE', 'Selesaikan semua modul terlebih dahulu');
      }

      const items = await manager
        .getRepository(QuestionnaireItem)
        .find({ where: { version: session.questionnaireVersion } });
      const given = new Map(answers.map((a) => [a.itemNo, a.answer]));
      if (given.size !== answers.length) {
        throw new AppError(400, 'VALIDATION_ERROR', 'itemNo tidak boleh kembar');
      }
      if (items.length === 0 || items.some((item) => !given.has(item.itemNo))) {
        throw new AppError(422, 'QUESTIONNAIRE_INCOMPLETE', 'Lengkapi seluruh pertanyaan wajib terlebih dahulu');
      }

      // Kelompok soal dan jumlahnya selalu dibaca dari bank versi sesi ini.
      const byModule = Object.fromEntries(
        Object.values(ModuleType).map((type) => {
          const group = items.filter((item) => item.moduleType === type);
          return [type, { yes: group.filter((item) => given.get(item.itemNo)).length, total: group.length }];
        }),
      ) as Record<ModuleType, { yes: number; total: number }>;

      for (const module of modules) {
        const { yes, total } = byModule[module.type];
        const result = finalResult(module.testScore!, yes, total);
        Object.assign(module, result, { ruleVersion: RULE_VERSION });
        await moduleRepo.update({ id: module.id }, { ...result, ruleVersion: RULE_VERSION });
      }

      const completedAt = new Date();
      const answerRepo = manager.getRepository(QuestionnaireAnswer);
      await answerRepo.save(
        items.map((item) =>
          answerRepo.create({ sessionId, itemNo: item.itemNo, answer: given.get(item.itemNo)!, answeredAt: completedAt }),
        ),
      );

      const report = await this.buildReport(manager, session, modules, byModule, completedAt);
      await manager
        .getRepository(ScreeningSession)
        .update({ id: sessionId }, { status: SessionStatus.COMPLETED, completedAt, report } as object);

      audio.push(
        ...(await manager.getRepository(MediaAsset).find({
          where: { moduleId: In(modules.map((m) => m.id)), kind: MediaKind.AUDIO, status: MediaStatus.ACTIVE },
        })),
      );
      return report;
    });

    for (const asset of audio) {
      await this.storage.delete(asset.storageKey);
      await this.media.update({ id: asset.id }, { status: MediaStatus.DELETED, deletedAt: new Date() });
    }
    return report;
  }

  private async buildReport(
    manager: EntityManager,
    session: ScreeningSession,
    modules: ScreeningModule[],
    byModule: Record<ModuleType, { yes: number; total: number }>,
    completedAt: Date,
  ) {
    const child = await manager.getRepository(Child).findOne({ where: { id: session.childId } });
    const recommendations = await manager.getRepository(Recommendation).find();
    const photo = await manager.getRepository(MediaAsset).findOne({
      where: {
        moduleId: modules.find((m) => m.type === ModuleType.DYSGRAPHIA)!.id,
        kind: MediaKind.HANDWRITING_IMAGE,
        status: MediaStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
    });

    const order = [ModuleType.DYSLEXIA, ModuleType.DYSCALCULIA, ModuleType.DYSGRAPHIA];
    const results = order.map((type) => {
      const module = modules.find((m) => m.type === type)!;
      return {
        type,
        title: MODULE_TITLES[type],
        testScore: module.testScore,
        questionnaireScore: module.questionnaireScore,
        finalScore: module.finalScore!,
        riskStatus: module.riskStatus!,
        label: RISK_LABELS[module.riskStatus!],
        triggeredCount: module.triggeredCount,
        indicatorTotal: module.indicatorTotal,
        confidence: module.confidence,
        indications: module.indications ?? [],
        metrics: publicMetrics(module),
        notes: module.notes ?? [],
        recommendation:
          recommendations.find((r) => r.moduleType === type && r.riskStatus === module.riskStatus)?.text ?? null,
        ...(type === ModuleType.DYSGRAPHIA ? { mediaId: photo?.id ?? null } : {}),
      };
    });

    const totals = Object.values(byModule);
    return {
      sessionId: session.id,
      completedAt: completedAt.toISOString(),
      ruleVersion: RULE_VERSION,
      child: { name: child!.name, ageYears: Math.floor(session.childAgeMonths / 12), level: session.level },
      results,
      questionnaire: {
        yesCount: totals.reduce((sum, t) => sum + t.yes, 0),
        total: totals.reduce((sum, t) => sum + t.total, 0),
        byModule,
      },
      comparison: session.kind === SessionKind.EVALUATION ? await this.compare(manager, session, results) : null,
      disclaimer: DISCLAIMER,
    };
  }

  /** Pembanding: sesi selesai terakhir sebelum treatment pertama. */
  private async compare(
    manager: EntityManager,
    session: ScreeningSession,
    results: { type: ModuleType; finalScore: number; label: string }[],
  ) {
    const attempts = await manager.getRepository(TreatmentAttempt).find({ where: { childId: session.childId } });
    if (attempts.length === 0) return null;
    const firstStart = Math.min(...attempts.map((a) => a.startedAt.getTime()));
    const sessions = await manager.getRepository(ScreeningSession).find({ where: { childId: session.childId } });
    const before = latestCompleted(
      sessions.filter((s) => s.id !== session.id && s.completedAt && s.completedAt.getTime() <= firstStart),
    );
    if (!before?.report) return null;
    return results.map((after) => {
      const old = before.report!.results.find((r: any) => r.type === after.type);
      return {
        type: after.type,
        beforeScore: old.finalScore,
        beforeLabel: old.label,
        afterScore: after.finalScore,
        afterLabel: after.label,
      };
    });
  }

  async report(userId: string, sessionId: string) {
    const session = await this.sessions.findOne({ where: { id: sessionId, userId } });
    if (!session || session.status !== SessionStatus.COMPLETED) throw sessionNotFound();
    return session.report;
  }

  private async assertOwner(userId: string, childId: string): Promise<void> {
    if (!(await this.children.exists({ where: { id: childId, userId } }))) throw childNotFound();
  }

  /** Sesi yang masih berjalan menyimpan data sementara, jadi tidak muncul kecuali diminta. */
  async history(userId: string, childId: string, query: HistoryQueryDto) {
    await this.assertOwner(userId, childId);
    const where = { childId, status: query.status ?? SessionStatus.COMPLETED };
    const total = await this.sessions.count({ where });
    const sessions = await this.sessions.find({
      where,
      order: { completedAt: 'DESC', startedAt: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return {
      total,
      items: sessions.map((s) => ({
        id: s.id,
        kind: s.kind,
        status: s.status,
        level: s.level,
        childAgeMonths: s.childAgeMonths,
        startedAt: s.startedAt,
        completedAt: s.completedAt,
        results: (s.report?.results ?? [])
          .filter((r: any) => !query.type || r.type === query.type)
          .map(({ type, title, testScore, finalScore, label }: any) => ({ type, title, testScore, finalScore, label })),
      })),
    };
  }

  async progress(userId: string, childId: string, type: ModuleType) {
    await this.assertOwner(userId, childId);
    const sessions = await this.sessions.find({
      where: { childId, status: SessionStatus.COMPLETED },
      order: { completedAt: 'ASC' },
    });
    return {
      type,
      points: sessions.map((s) => {
        const result = s.report!.results.find((r: any) => r.type === type);
        return { date: s.completedAt, label: result.label, score: result.finalScore };
      }),
    };
  }

  /** Foto tulisan milik akun ini. Rekaman tidak pernah bisa diunduh. */
  async photo(userId: string, assetId: string): Promise<{ data: Buffer; mimeType: string }> {
    const notFound = () => new AppError(404, 'NOT_FOUND', 'File tidak ditemukan');
    const asset = await this.media.findOne({ where: { id: assetId } });
    if (!asset || asset.status !== MediaStatus.ACTIVE || asset.kind === MediaKind.AUDIO) throw notFound();
    if (!(await this.children.exists({ where: { id: asset.childId, userId } }))) throw notFound();
    const data = await this.storage.get(asset.storageKey).catch(() => {
      throw notFound();
    });
    return { data, mimeType: asset.mimeType };
  }

  async questionnaireItems(repo: Repository<QuestionnaireItem>) {
    const active = await repo.find({ where: { isActive: true } });
    const version = Math.max(0, ...active.map((item) => item.version));
    const items = active
      .filter((item) => item.version === version)
      .sort((a, b) => a.itemNo - b.itemNo)
      .map((item) => ({ itemNo: item.itemNo, type: item.moduleType, text: item.text }));
    return { version, items, total: items.length };
  }
}
