import { CallHandler, ExecutionContext, mixin, NestInterceptor, PayloadTooLargeException, Type } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AppError } from './app-error.js';

export interface UploadedBinary {
  buffer: Buffer;
  size: number;
}

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

/** FileInterceptor dengan error ukuran sesuai kontrak, bukan "File too large". */
export function upload(field: string, maxBytes: number, tooLarge: () => AppError): Type<NestInterceptor> {
  const Base = FileInterceptor(field, { limits: { fileSize: maxBytes, files: 1 } });
  class UploadInterceptor extends Base {
    async intercept(context: ExecutionContext, next: CallHandler) {
      try {
        return await super.intercept(context, next);
      } catch (error) {
        if (error instanceof PayloadTooLargeException) throw tooLarge();
        throw error;
      }
    }
  }
  return mixin(UploadInterceptor);
}

export const imageUpload = () =>
  upload('image', MAX_IMAGE_BYTES, () => new AppError(413, 'IMAGE_TOO_LARGE', 'Ukuran foto maksimal 8 MB'));

export const audioUpload = () =>
  upload('audio', MAX_AUDIO_BYTES, () => new AppError(413, 'AUDIO_TOO_LARGE', 'Ukuran rekaman terlalu besar'));
