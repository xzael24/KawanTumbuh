import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppError } from './app-error.js';
import { logJson } from './log.js';
import { currentRequestId } from './request-context.js';

const CODES: Record<number, string> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA',
  422: 'UNPROCESSABLE',
  429: 'RATE_LIMITED',
  503: 'AI_UNAVAILABLE',
};

export interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details: unknown;
}

export function toErrorBody(exception: unknown): ErrorBody {
  if (exception instanceof AppError) {
    return {
      statusCode: exception.getStatus(),
      code: exception.code,
      message: exception.message,
      details: exception.details,
    };
  }

  // HttpException bawaan Nest, atau error parser body (punya statusCode dan expose).
  const raw = exception as { statusCode?: number; expose?: boolean } | null;
  const status =
    exception instanceof HttpException
      ? exception.getStatus()
      : raw?.expose && typeof raw.statusCode === 'number'
        ? raw.statusCode
        : 500;

  if (status >= 500 && status !== 503) {
    return { statusCode: status, code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan di server', details: null };
  }

  let message = exception instanceof HttpException ? exception.message : 'Isi request tidak bisa dibaca';
  let details: unknown = null;
  if (exception instanceof HttpException) {
    const response = exception.getResponse();
    const list = typeof response === 'object' ? (response as { message?: unknown }).message : null;
    if (Array.isArray(list)) {
      message = list.join('\n');
      details = list;
    }
  }
  if (status === 404 && message.startsWith('Cannot ')) message = 'Tidak ditemukan';

  return { statusCode: status, code: CODES[status] ?? 'ERROR', message, details };
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const body = toErrorBody(exception);
    const requestId = currentRequestId() ?? null;

    if (body.statusCode >= 500) {
      const error = exception as Error;
      logJson('error', { requestId, code: body.code, error: error?.message, stack: error?.stack });
    }

    res.status(body.statusCode).json({
      ...body,
      requestId,
      timestamp: new Date().toISOString(),
      path: req.originalUrl.split('?')[0],
    });
  }
}
