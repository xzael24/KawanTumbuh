import { HttpException } from '@nestjs/common';

/** Satu-satunya error aplikasi: status HTTP, kode mesin, dan pesan untuk pengguna. */
export class AppError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly details: unknown = null,
  ) {
    super(message, status);
  }
}
