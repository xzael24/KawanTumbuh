import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { AiClient, AiRejected } from '../ai/ai-client.js';
import { handwritingNotDetected } from '../ai/ai.service.js';
import { AppError } from '../common/app-error.js';
import { createHashHex } from '../common/crypto.util.js';
import { MediaKind, MediaStatus, ModuleStatus, ModuleType, SessionStatus } from '../common/enums.js';
import type { UploadedBinary } from '../common/upload.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { assertPhotoQuality } from '../media/image-quality.js';
import { normalizeImage } from '../media/image.js';
import { storageKeys, StorageService } from '../media/storage.service.js';
import {
  AUDIO_MAX_MS,
  AUDIO_MIN_MS,
  AUDIO_TOLERANCE_MS,
  DYSCALCULIA_TRIALS,
  DYSCALCULIA_TIME_LIMIT_MS,
  PROCESSING_STALE_MS,
  RULE_VERSION,
} from '../scoring/constants.js';
import { dyscalculiaTestScore, dyslexiaTestScore, round2 } from '../scoring/score.js';
import { wavDurationMs } from '../scoring/wav.js';
import type { DyscalculiaDto, DyslexiaDto } from './dto/screening.dto.js';
import { DyscalculiaTrial } from './entities/dyscalculia-trial.entity.js';
import { ScreeningModule } from './entities/screening-module.entity.js';
import { ScreeningSession } from './entities/screening-session.entity.js';
import { lockSession, sessionExpired } from './session-access.js';
import { moduleResult, sortModules } from './views.js';

const SPELLING_NOTE = 'Anak masih membaca dengan mengeja. Ini wajar di tahap awal, pantau perkembangannya.';
const RECORDING_FIELDS = [
  'kataTarget',
  'kataBenar',
  'kesalahanKata',
  'hurufTarget',
  'kesalahanHuruf',
  'sisipanKata',
  'durasiBacaDetik',
  'diamDetik',
  'hesitationCount',
];

interface TextState {
  status: 'pending' | 'needs_retry' | 'done';
  recordings: number;
  assetId?: string;
  durationMs: number;
  clientDurationMs: number | null;
  analysis?: Record<string, any>;
}
type Texts = Partial<Record<1 | 2, TextState>>;

interface Claim {
  userId: string;
  session: ScreeningSession;
  module: ScreeningModule;
  modules: ScreeningModule[];
  /** Keadaan sebelum diklaim, untuk dikembalikan bila input ditolak. */
  previous: ModuleStatus;
  /** true bila modul sudah punya hasil dan tidak perlu diproses. */
  done: boolean;
}

const scoredFields = () => ({
  status: ModuleStatus.SCORED,
  ruleVersion: RULE_VERSION,
  errorCode: null,
  scoredAt: new Date(),
});

@Injectable()
export class ModulesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(ScreeningModule) private readonly modules: Repository<ScreeningModule>,
    @InjectRepository(DyscalculiaTrial) private readonly trials: Repository<DyscalculiaTrial>,
    @InjectRepository(MediaAsset) private readonly media: Repository<MediaAsset>,
    private readonly storage: StorageService,
    private readonly ai: AiClient,
  ) {}

  // ---------------------------------------------------------------- diskalkulia

  async submitDyscalculia(userId: string, sessionId: string, dto: DyscalculiaDto) {
    if (dto.trials.length < DYSCALCULIA_TRIALS) {
      throw new AppError(422, 'TRIALS_INSUFFICIENT', 'Minimal 10 trial diperlukan untuk menilai');
    }
    const answers = new Map(dto.trials.map((trial) => [trial.trialNo, trial]));
    if (answers.size !== DYSCALCULIA_TRIALS) {
      throw new AppError(400, 'VALIDATION_ERROR', 'trialNo harus 1 sampai 10 tanpa ada yang kembar');
    }

    const claim = await this.claim(userId, sessionId, ModuleType.DYSCALCULIA);
    if (claim.done) return this.result(claim);

    return this.guard(claim, async () => {
      // Benar atau salah ditentukan dari stimulus tersimpan, bukan dari client.
      const rows = claim.session.stimulus.dyscalculia.trials.map((item: any) => {
        const sent = answers.get(item.trialNo)!;
        const answer = sent.timedOut ? null : (sent.answer ?? null);
        return this.trials.create({
          moduleId: claim.module.id,
          trialNo: item.trialNo,
          itemType: item.type,
          dotCount: item.dotCount,
          questionText: item.text,
          correctAnswer: item.correctAnswer,
          options: item.options,
          answer,
          isCorrect: answer === item.correctAnswer,
          rtMs: sent.timedOut ? DYSCALCULIA_TIME_LIMIT_MS : sent.rtMs,
          rtLimitMs: null,
          timedOut: sent.timedOut,
          isProblem: false,
        });
      });
      await this.trials.delete({ moduleId: claim.module.id });
      await this.trials.save(rows);
      return this.scoreDyscalculia(claim);
    });
  }

  private async scoreDyscalculia(claim: Claim) {
    const rows = await this.trials.find({ where: { moduleId: claim.module.id }, order: { trialNo: 'ASC' } });
    const { body, latencyMs } = await this.ai
      .post('AI_DYSCALCULIA_URL', '/analyze/dyscalculia', {
        level: claim.session.level,
        sesi_tes: rows.map((row) => ({
          tipe: row.itemType,
          ...(row.itemType === 'hitung' ? { jumlah_titik: row.dotCount } : {}),
          rt_ms: row.rtMs,
          benar: row.isCorrect,
          habis_waktu: row.timedOut,
        })),
      })
      .catch((error: unknown) => {
        if (error instanceof AiRejected && error.code === 'TRIALS_INSUFFICIENT') {
          throw new AppError(422, 'TRIALS_INSUFFICIENT', 'Minimal 10 trial diperlukan untuk menilai');
        }
        throw error;
      });

    for (const trial of body.trial) {
      await this.trials.update(
        { moduleId: claim.module.id, trialNo: trial.nomor },
        { isProblem: trial.bermasalah, rtLimitMs: trial.batasMs },
      );
    }
    await this.finish(claim, {
      ...scoredFields(),
      testScore: dyscalculiaTestScore(body.jumlahBermasalah, body.jumlahTrial),
      triggeredCount: body.jumlahBermasalah,
      indicatorTotal: body.jumlahTrial,
      indications: body.detail,
      notes: [],
      metrics: body,
      engineVersion: body.engineVersion,
      aiRaw: body,
      aiLatencyMs: latencyMs,
    });
    return this.result(claim);
  }

  // ---------------------------------------------------------------- disleksia

  async submitDyslexia(userId: string, sessionId: string, dto: DyslexiaDto, file?: UploadedBinary) {
    if (!file) throw new AppError(400, 'VALIDATION_ERROR', 'Rekaman wajib diunggah');
    const durationMs = wavDurationMs(file.buffer);
    if (durationMs === null) throw new AppError(415, 'AUDIO_FORMAT', 'Format rekaman harus WAV');
    if (durationMs < AUDIO_MIN_MS) {
      throw new AppError(422, 'AUDIO_TOO_SHORT', 'Rekaman terlalu pendek, minimal 5 detik');
    }
    if (durationMs > AUDIO_MAX_MS + AUDIO_TOLERANCE_MS) {
      throw new AppError(422, 'AUDIO_TOO_LONG', 'Durasi rekaman maksimal 60 detik');
    }

    const claim = await this.claim(userId, sessionId, ModuleType.DYSLEXIA);
    const { textNo } = dto;
    if (claim.done) return textNo === 1 ? this.textAccepted() : this.result(claim);

    return this.guard(claim, async () => {
      const texts: Texts = claim.module.metrics?.texts ?? {};
      if (textNo === 2 && texts[1]?.status !== 'done') {
        throw new AppError(409, 'MODULE_OUT_OF_ORDER', 'Kirim rekaman teks 1 terlebih dahulu');
      }
      const state = texts[textNo];
      if (state?.status === 'done') {
        // Teks sudah dinilai. Untuk teks 2 berarti penilaian gabungan tadi gagal.
        if (textNo === 2) return this.scoreDyslexia(claim, texts);
        await this.release(claim, claim.previous);
        return this.textAccepted();
      }

      if (state?.assetId) await this.dropAudio(state.assetId);
      const assetId = randomUUID();
      const key = storageKeys.audio(assetId);
      await this.storage.put(key, file.buffer);
      await this.media.save(
        this.media.create({
          id: assetId,
          moduleId: claim.module.id,
          treatmentAttemptId: null,
          childId: claim.session.childId,
          kind: MediaKind.AUDIO,
          status: MediaStatus.ACTIVE,
          storageKey: key,
          mimeType: 'audio/wav',
          sizeBytes: file.buffer.length,
          sha256: createHashHex(file.buffer),
          durationMs,
        }),
      );
      texts[textNo] = {
        status: 'pending',
        recordings: state?.recordings ?? 0,
        assetId,
        durationMs,
        clientDurationMs: dto.durationMs ?? null,
      };
      await this.modules.update({ id: claim.module.id }, { metrics: { texts } } as object);
      return this.analyzeText(claim, texts, textNo);
    });
  }

  private textAccepted() {
    return { textNo: 1, status: 'processing', nextTextNo: 2 };
  }

  private async analyzeText(claim: Claim, texts: Texts, textNo: 1 | 2): Promise<unknown> {
    const state = texts[textNo]!;
    const audio = await this.storage.get(storageKeys.audio(state.assetId!));
    const form = new FormData();
    form.append('audio', new Blob([new Uint8Array(audio)], { type: 'audio/wav' }), 'audio.wav');
    form.append('teks_target', claim.session.stimulus.dyslexia.texts[textNo - 1].text);

    let response;
    try {
      response = await this.ai.post('AI_DYSLEXIA_URL', '/analyze/audio', form);
    } catch (error) {
      // Rekaman hanya disimpan untuk coba ulang bila layanan yang gagal.
      if (!(error instanceof AiRejected)) throw error;
      await this.dropAudio(state.assetId!);
      if (error.code === 'AUDIO_NO_VOICE') {
        throw new AppError(422, 'AUDIO_NO_VOICE', 'Suara tidak terdeteksi, coba di ruangan lebih tenang');
      }
      if (error.code === 'AUDIO_UNREADABLE') {
        throw new AppError(422, 'AUDIO_UNREADABLE', 'Rekaman tidak dapat dibaca, silakan rekam ulang');
      }
      throw error;
    }
    await this.dropAudio(state.assetId!);

    const analysis = { ...response.body, latencyMs: response.latencyMs };
    // Pengulangan hanya 1 kali per teks, dan rekaman penuh 60 detik langsung dinilai.
    const needsRetry = analysis.perluDiulang && state.durationMs < AUDIO_MAX_MS && state.recordings === 0;
    texts[textNo] = {
      ...state,
      assetId: undefined,
      recordings: state.recordings + 1,
      status: needsRetry ? 'needs_retry' : 'done',
      analysis,
    };

    if (needsRetry) {
      await this.release(claim, ModuleStatus.NEEDS_RETRY, { metrics: { texts } });
      return { textNo, status: 'needs_retry' };
    }
    if (textNo === 1) {
      await this.release(claim, ModuleStatus.PENDING, { metrics: { texts } });
      return this.textAccepted();
    }
    await this.modules.update({ id: claim.module.id }, { metrics: { texts } } as object);
    return this.scoreDyslexia(claim, texts);
  }

  private async scoreDyslexia(claim: Claim, texts: Texts) {
    const recordings = [texts[1]!.analysis!, texts[2]!.analysis!];
    const { body, latencyMs } = await this.ai.post('AI_DYSLEXIA_URL', '/score/dyslexia', {
      level: claim.session.level,
      rekaman: recordings.map((r) => Object.fromEntries(RECORDING_FIELDS.map((field) => [field, r[field]]))),
    });
    await this.finish(claim, {
      ...scoredFields(),
      testScore: dyslexiaTestScore(body.jumlahIndikator),
      triggeredCount: body.jumlahIndikator,
      indicatorTotal: 5,
      indications: body.detail,
      notes: body.bacaDieja ? [SPELLING_NOTE] : [],
      metrics: { ...body, texts },
      engineVersion: body.engineVersion,
      aiRaw: { analyze: recordings, score: body },
      aiLatencyMs: latencyMs,
    });
    return this.result(claim);
  }

  private async dropAudio(assetId: string): Promise<void> {
    await this.storage.delete(storageKeys.audio(assetId));
    await this.media.update({ id: assetId }, { status: MediaStatus.DELETED, deletedAt: new Date() });
  }

  // ---------------------------------------------------------------- disgrafia

  async submitDysgraphia(userId: string, sessionId: string, file?: UploadedBinary) {
    if (!file) throw new AppError(400, 'VALIDATION_ERROR', 'Foto wajib diunggah');
    const image = await normalizeImage(file.buffer);
    await assertPhotoQuality(image.data);
    const sha256 = createHashHex(image.data);

    const claim = await this.claim(userId, sessionId, ModuleType.DYSGRAPHIA, { replace: true });
    return this.guard(claim, async () => {
      const current = await this.activePhoto(claim.module.id);
      // Kiriman ulang foto yang sama tidak memanggil AI lagi.
      if (claim.previous === ModuleStatus.SCORED && current?.sha256 === sha256) {
        await this.release(claim, claim.previous);
        return this.result(claim, current.id);
      }
      const assetId = randomUUID();
      const key = storageKeys.handwriting(claim.session.childId, claim.session.id, assetId);
      await this.storage.put(key, image.data);
      const asset = await this.media.save(
        this.media.create({
          id: assetId,
          moduleId: claim.module.id,
          treatmentAttemptId: null,
          childId: claim.session.childId,
          kind: MediaKind.HANDWRITING_IMAGE,
          status: MediaStatus.ACTIVE,
          storageKey: key,
          mimeType: 'image/jpeg',
          sizeBytes: image.data.length,
          sha256,
          width: image.width,
          height: image.height,
        }),
      );
      return this.scoreDysgraphia(claim, asset, image.data);
    });
  }

  private async scoreDysgraphia(claim: Claim, asset: MediaAsset, image: Buffer) {
    const form = new FormData();
    form.append('image', new Blob([new Uint8Array(image)], { type: 'image/jpeg' }), 'image.jpg');
    form.append('mode', 'auto');

    let body: any;
    let latencyMs: number;
    try {
      ({ body, latencyMs } = await this.ai.post('AI_DYSGRAPHIA_URL', '/analyze/dysgraphia', form));
      if (body.label === null || body.isHandwriting === false) throw handwritingNotDetected();
    } catch (error) {
      const unavailable = error instanceof AppError && error.code === 'AI_UNAVAILABLE';
      // Foto baru disimpan hanya bila bisa dipakai untuk coba ulang.
      if (!unavailable || claim.previous === ModuleStatus.SCORED) await this.dropPhoto(asset);
      if (unavailable && claim.previous === ModuleStatus.SCORED) {
        await this.release(claim, ModuleStatus.SCORED);
      }
      throw error instanceof AiRejected ? handwritingNotDetected() : error;
    }

    const { processedImageBase64: _discarded, ...raw } = body;
    const testScore = round2(body.probabilities.potential);
    await this.finish(claim, {
      ...scoredFields(),
      testScore,
      triggeredCount: null,
      indicatorTotal: null,
      confidence: body.confidence,
      indications: [`Model menilai kemungkinan tanda kesulitan menulis sebesar ${Math.round(testScore)}%`],
      notes: [],
      metrics: { lineCount: body.lineCount, skewDegrees: body.skewDegrees, features: body.features },
      engineVersion: body.modelVersion,
      aiRaw: raw,
      aiLatencyMs: latencyMs,
    });

    // Foto lama baru dihapus setelah foto baru berhasil dinilai.
    const others = await this.media.find({
      where: { moduleId: claim.module.id, kind: MediaKind.HANDWRITING_IMAGE, status: MediaStatus.ACTIVE },
    });
    for (const old of others.filter((other) => other.id !== asset.id)) {
      await this.media.update({ id: old.id }, { status: MediaStatus.REPLACED, deletedAt: new Date() });
      await this.storage.delete(old.storageKey);
    }
    return this.result(claim, asset.id);
  }

  private async dropPhoto(asset: MediaAsset): Promise<void> {
    await this.storage.delete(asset.storageKey);
    await this.media.delete({ id: asset.id });
  }

  private activePhoto(moduleId: string): Promise<MediaAsset | null> {
    return this.media.findOne({
      where: { moduleId, kind: MediaKind.HANDWRITING_IMAGE, status: MediaStatus.ACTIVE },
      order: { createdAt: 'DESC' },
    });
  }

  // ---------------------------------------------------------------- coba ulang

  async retry(userId: string, sessionId: string, type: ModuleType) {
    const claim = await this.claim(userId, sessionId, type, { retry: true });
    return this.guard(claim, async () => {
      if (type === ModuleType.DYSCALCULIA) return this.scoreDyscalculia(claim);

      if (type === ModuleType.DYSGRAPHIA) {
        const asset = await this.activePhoto(claim.module.id);
        if (!asset) throw new AppError(409, 'CONFLICT', 'Tidak ada foto untuk diproses ulang, kirim foto lagi');
        return this.scoreDysgraphia(claim, asset, await this.storage.get(asset.storageKey));
      }

      const texts: Texts = claim.module.metrics?.texts ?? {};
      const pending = ([1, 2] as const).find((n) => texts[n]?.status === 'pending');
      if (pending) return this.analyzeText(claim, texts, pending);
      if (texts[1]?.status === 'done' && texts[2]?.status === 'done') return this.scoreDyslexia(claim, texts);
      throw new AppError(409, 'CONFLICT', 'Tidak ada rekaman untuk diproses ulang, rekam lagi');
    });
  }

  // ---------------------------------------------------------------- klaim modul

  /**
   * Tandai modul "processing" dalam transaksi singkat. Transaksi tidak ditahan selama
   * menunggu AI.
   */
  private claim(
    userId: string,
    sessionId: string,
    type: ModuleType,
    options: { replace?: boolean; retry?: boolean } = {},
  ): Promise<Claim> {
    return this.dataSource.transaction(async (manager) => {
      const session = await lockSession(manager, userId, sessionId);
      const repo = manager.getRepository(ScreeningModule);
      const modules = sortModules(await repo.find({ where: { sessionId } }));
      const module = modules.find((m) => m.type === type)!;

      const stale =
        module.status === ModuleStatus.PROCESSING &&
        Date.now() - (module.submittedAt?.getTime() ?? 0) > PROCESSING_STALE_MS;
      const previous = stale ? ModuleStatus.FAILED : module.status;
      const claim = { userId, session, module, modules, previous, done: false };

      if (previous === ModuleStatus.PROCESSING) {
        throw new AppError(409, 'MODULE_PROCESSING', 'Hasil sedang diproses, tunggu sebentar');
      }
      if (options.retry && previous !== ModuleStatus.FAILED) {
        throw new AppError(409, 'CONFLICT', 'Modul ini tidak perlu diproses ulang');
      }
      if (previous === ModuleStatus.SCORED && !options.replace) return { ...claim, done: true };
      if (session.status === SessionStatus.COMPLETED) {
        throw new AppError(409, 'CONFLICT', 'Sesi sudah selesai, hasilnya tidak bisa diubah');
      }
      if (modules.some((m) => m.sortOrder < module.sortOrder && m.status !== ModuleStatus.SCORED)) {
        throw new AppError(409, 'MODULE_OUT_OF_ORDER', 'Modul harus dikerjakan berurutan');
      }

      const patch = { status: ModuleStatus.PROCESSING, attempts: module.attempts + 1, submittedAt: new Date() };
      await repo.update({ id: module.id }, patch);
      Object.assign(module, patch);
      return claim;
    });
  }

  /** Simpan hasil; dibuang bila sesi sudah dihapus atau klaim diambil alih. */
  private async finish(claim: Claim, patch: Partial<ScreeningModule>): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await lockSession(manager, claim.userId, claim.session.id);
      const result = await manager
        .getRepository(ScreeningModule)
        .update({ id: claim.module.id, attempts: claim.module.attempts }, patch as object);
      if (!result.affected) {
        throw new AppError(409, 'MODULE_PROCESSING', 'Hasil sedang diproses, tunggu sebentar');
      }
    });
    Object.assign(claim.module, patch);
  }

  /** Lepas klaim tanpa hasil baru. Tidak berbuat apa-apa bila klaim sudah dilepas. */
  private async release(claim: Claim, status: ModuleStatus, extra: object = {}, errorCode: string | null = null) {
    await this.modules.update(
      { id: claim.module.id, attempts: claim.module.attempts, status: ModuleStatus.PROCESSING },
      { status, errorCode, ...extra },
    );
    claim.module.status = status;
  }

  private async guard<T>(claim: Claim, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      const code = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
      const previous = claim.previous === ModuleStatus.FAILED ? ModuleStatus.FAILED : claim.previous;
      // Gagal layanan: status failed supaya bisa dicoba ulang. Input ditolak: kembali semula.
      await this.release(claim, code === 'AI_UNAVAILABLE' ? ModuleStatus.FAILED : previous, {}, code);
      const alive = await this.modules.exists({ where: { id: claim.module.id } });
      if (!alive) {
        // Sesi dihapus selagi AI bekerja: buang juga file yang sempat ditulis.
        await this.storage.delete(storageKeys.sessionDir(claim.session.childId, claim.session.id));
        throw sessionExpired();
      }
      throw error;
    }
  }

  private async result(claim: Claim, mediaId?: string) {
    const photo = claim.module.type === ModuleType.DYSGRAPHIA && !mediaId
      ? await this.activePhoto(claim.module.id)
      : null;
    return moduleResult(claim.module, claim.modules, mediaId ?? photo?.id);
  }
}
