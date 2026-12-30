import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Child } from '../children/entities/child.entity.js';
import { RISK_LABELS, SessionStatus } from '../common/enums.js';
import { currentRequestId } from '../common/request-context.js';
import { logJson } from '../common/log.js';
import { jakartaDate } from '../common/time.js';
import { latestCompleted } from '../reports/reports.service.js';
import { ageInMonths, levelForAge } from '../scoring/age.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import { AiClient, aiUnavailable, AiRejected } from './ai-client.js';
import type { ChatDto } from './dto/chat.dto.js';

/** Sama untuk kirim dan hapus, supaya percakapan antar akun dan antar anak tidak tercampur. */
const combinedSessionId = (userId: string, childId: string | undefined, raw: string | undefined) =>
  `${userId}:${childId ?? 'none'}:${raw?.trim() || 'default'}`;

@Injectable()
export class ChatService {
  constructor(
    private readonly client: AiClient,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(ScreeningSession) private readonly sessions: Repository<ScreeningSession>,
  ) {}

  private async activeChild(userId: string): Promise<Child | undefined> {
    const user = await this.users.findOne({ where: { id: userId } });
    const children = await this.children.find({ where: { userId }, order: { createdAt: 'DESC' } });
    return children.find((child) => child.id === user?.activeChildId) ?? children[0];
  }

  /** Umur, level, dan label terbaru saja. Nama anak tidak dikirim ke penyedia LLM. */
  private async context(child: Child) {
    const months = ageInMonths(child.dateOfBirth, jakartaDate());
    const latest = latestCompleted(
      await this.sessions.find({ where: { childId: child.id, status: SessionStatus.COMPLETED } }),
    );
    return {
      umurTahun: Math.floor(months / 12),
      level: levelForAge(months),
      hasilSkrining:
        latest?.report?.results.map((r: any) => ({ gangguan: r.title, label: r.label ?? RISK_LABELS[r.riskStatus as keyof typeof RISK_LABELS] })) ??
        null,
      catatan: 'Hasil skrining adalah deteksi awal, bukan diagnosis. Ingatkan hal ini dalam jawaban.',
    };
  }

  async send(userId: string, dto: ChatDto) {
    const child = await this.activeChild(userId);
    const payload = {
      message: dto.message,
      session_id: combinedSessionId(userId, child?.id, dto.session_id),
      user_context: child ? await this.context(child) : null,
    };
    try {
      const { body } = await this.client.post('AI_CHATBOT_URL', '/chat', payload);
      // Id gabungan memuat userId dan childId, jadi yang dikembalikan id asli dari Flutter.
      return { ...body, session_id: dto.session_id?.trim() || 'default' };
    } catch (error) {
      if (error instanceof AiRejected) throw aiUnavailable();
      throw error;
    }
  }

  /** Selalu berhasil bagi Flutter: riwayat di layanan hanya di memori. */
  async clear(userId: string, sessionId: string): Promise<void> {
    const child = await this.activeChild(userId);
    try {
      await this.client.delete('AI_CHATBOT_URL', `/session/${encodeURIComponent(combinedSessionId(userId, child?.id, sessionId))}`);
    } catch (error) {
      logJson('warn', { requestId: currentRequestId(), ai: 'AI_CHATBOT_URL', error: (error as Error).message });
    }
  }
}
