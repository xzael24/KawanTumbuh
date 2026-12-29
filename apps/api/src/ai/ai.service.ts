import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ChatDto } from './dto/chat.dto.js';

export interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

const DEFAULT_TIMEOUT_MS = 60_000;

@Injectable()
export class AiService {
  constructor(private readonly configService: ConfigService) {}

  private getTimeoutMs(): number {
    const raw = this.configService.get<string>('AI_TIMEOUT_MS');
    const parsed = raw ? Number(raw) : DEFAULT_TIMEOUT_MS;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
  }

  private getBaseUrl(key: 'AI_DYSGRAPHIA_URL' | 'AI_CHATBOT_URL'): string {
    const url = this.configService.get<string>(key)?.trim();
    if (!url) {
      throw new ServiceUnavailableException(`${key} belum dikonfigurasi`);
    }
    return url.replace(/\/+$/, '');
  }

  async analyzeDysgraphia(
    file: UploadedImageFile,
    mode?: string,
  ): Promise<unknown> {
    const baseUrl = this.getBaseUrl('AI_DYSGRAPHIA_URL');
    const form = new FormData();
    const blob = new Blob([new Uint8Array(file.buffer)], {
      type: file.mimetype || 'application/octet-stream',
    });
    form.append('image', blob, file.originalname || 'image.jpg');
    if (mode) {
      form.append('mode', mode);
    }

    return this.requestJson(`${baseUrl}/analyze/dysgraphia`, {
      method: 'POST',
      body: form,
    });
  }

  async chat(userId: string, dto: ChatDto): Promise<unknown> {
    const baseUrl = this.getBaseUrl('AI_CHATBOT_URL');
    const rawSessionId = dto.session_id?.trim() || 'default';
    const scopedSessionId = `${userId}:${rawSessionId}`;

    const payload: Record<string, unknown> = {
      message: dto.message,
      session_id: scopedSessionId,
    };
    if (dto.user_context !== undefined) {
      payload.user_context = dto.user_context;
    }

    return this.requestJson(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  private async requestJson(url: string, init: RequestInit): Promise<unknown> {
    const timeoutMs = this.getTimeoutMs();
    try {
      const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });

      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new HttpException(
          body ?? { message: `AI service error (${response.status})` },
          response.status,
        );
      }

      return body;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      if (
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError')
      ) {
        throw new GatewayTimeoutException('AI service timeout');
      }
      throw new BadGatewayException(
        error instanceof Error
          ? `Gagal menghubungi AI service: ${error.message}`
          : 'Gagal menghubungi AI service',
      );
    }
  }
}
