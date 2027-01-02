import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { assertJpegOrPng } from '../media/image.js';
import type { UploadedBinary } from '../common/upload.js';
import { AiClient, AiRejected } from './ai-client.js';

export const handwritingNotDetected = () =>
  new AppError(422, 'HANDWRITING_NOT_DETECTED', 'Tulisan belum dapat dianalisis, silakan foto ulang');

@Injectable()
export class AiService {
  constructor(private readonly client: AiClient) {}

  /** Endpoint lama; dihapus setelah Flutter memakai endpoint skrining. */
  async analyzeDysgraphia(file: UploadedBinary, mode?: string): Promise<unknown> {
    assertJpegOrPng(file.buffer);
    const form = new FormData();
    form.append('image', new Blob([new Uint8Array(file.buffer)], { type: 'image/jpeg' }), 'image.jpg');
    if (mode) form.append('mode', mode);
    try {
      return (await this.client.post('AI_DYSGRAPHIA_URL', '/analyze/dysgraphia', form)).body;
    } catch (error) {
      if (error instanceof AiRejected) throw handwritingNotDetected();
      throw error;
    }
  }
}
