import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { assertJpegOrPng } from '../media/image.js';
import type { UploadedBinary } from '../common/upload.js';
import { AiClient, AiRejected } from './ai-client.js';
import type { ChatDto } from './dto/chat.dto.js';

export const handwritingNotDetected = () =>
  new AppError(422, 'HANDWRITING_NOT_DETECTED', 'Tulisan belum dapat dianalisis, silakan foto ulang');

@Injectable()
export class AiService {
  constructor(private readonly client: AiClient) {}

  /** Endpoint lama; dihapus setelah Flutter memakai endpoint skrining. */
  async analyzeDysgraphia(file: UploadedBinary, mode?: string): Promise<unknown> {
    assertJpegOrPng(file.buffer);
    const form = new FormData();
    form.append('image', new Blob([new Uint8Array(file.buffer)]), 'image.jpg');
    if (mode) form.append('mode', mode);
    try {
      return (await this.client.post('AI_DYSGRAPHIA_URL', '/analyze/dysgraphia', form)).body;
    } catch (error) {
      if (error instanceof AiRejected) throw handwritingNotDetected();
      throw error;
    }
  }

  async chat(userId: string, dto: ChatDto): Promise<unknown> {
    const payload: Record<string, unknown> = {
      message: dto.message,
      session_id: `${userId}:${dto.session_id?.trim() || 'default'}`,
    };
    if (dto.user_context !== undefined) payload.user_context = dto.user_context;
    return (await this.client.post('AI_CHATBOT_URL', '/chat', payload)).body;
  }
}
