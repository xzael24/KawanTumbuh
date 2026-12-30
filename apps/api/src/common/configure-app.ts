import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { ErrorFilter } from './error.filter.js';
import { logJson } from './log.js';
import { requestContext, resolveRequestId } from './request-context.js';
import type { AuthenticatedRequest } from '../auth/jwt-auth.guard.js';

function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const started = Date.now();
  const requestId = resolveRequestId(req.headers['x-request-id']);
  res.setHeader('X-Request-ID', requestId);
  res.on('finish', () => {
    logJson('info', {
      requestId,
      userId: (req as AuthenticatedRequest).user?.sub ?? null,
      method: req.method,
      // Pola route, bukan URL asli, supaya query dan id tidak ikut tercatat.
      route: (req.route as { path?: string } | undefined)?.path ?? 'unmatched',
      status: res.statusCode,
      latencyMs: Date.now() - started,
    });
  });
  requestContext.run({ requestId }, next);
}

/** Dipakai bersama oleh main.ts dan uji e2e supaya perilakunya sama. */
export function configureApp(app: INestApplication): void {
  app.use(requestLogger);

  // CORS_ORIGINS: daftar origin dipisah koma, atau "*" untuk development.
  const origins = process.env.CORS_ORIGINS?.trim();
  app.enableCors({
    origin: origins && origins !== '*' ? origins.split(',').map((origin) => origin.trim()) : true,
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, stopAtFirstError: true }));
  app.useGlobalFilters(new ErrorFilter());

  // /health sengaja di luar prefix agar healthcheck Docker tetap sederhana.
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
}
