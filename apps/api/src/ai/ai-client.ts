import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppError } from '../common/app-error.js';
import { logJson } from '../common/log.js';
import { currentRequestId } from '../common/request-context.js';

export type AiUrlKey = 'AI_DYSGRAPHIA_URL' | 'AI_DYSCALCULIA_URL' | 'AI_DYSLEXIA_URL' | 'AI_CHATBOT_URL';

/** Seluruh proses termasuk coba ulang harus selesai sebelum Cloudflare memutus koneksi. */
const TOTAL_BUDGET_MS = 80_000;
const DEFAULT_TIMEOUT_MS = 60_000;

export const aiUnavailable = () =>
  new AppError(503, 'AI_UNAVAILABLE', 'Hasil sedang diproses, silakan coba lagi nanti');

/** Layanan menolak isi request (4xx). Modul pemanggil memetakannya ke error aplikasi. */
export class AiRejected extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
  ) {
    super(`AI menolak request: ${status} ${code ?? ''}`);
  }
}

export interface AiResponse {
  body: any;
  latencyMs: number;
}

@Injectable()
export class AiClient {
  constructor(private readonly config: ConfigService) {}

  private get timeoutMs(): number {
    const parsed = Number(this.config.get<string>('AI_TIMEOUT_MS'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
  }

  /** Tanpa coba ulang: hanya untuk bersih-bersih yang boleh gagal. */
  async delete(key: AiUrlKey, path: string): Promise<void> {
    const base = this.config.get<string>(key)?.trim().replace(/\/+$/, '');
    if (!base) throw aiUnavailable();
    const response = await fetch(`${base}${path}`, { method: 'DELETE', signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw aiUnavailable();
  }

  async post(key: AiUrlKey, path: string, body: FormData | object): Promise<AiResponse> {
    const base = this.config.get<string>(key)?.trim().replace(/\/+$/, '');
    if (!base) {
      logJson('error', { requestId: currentRequestId(), ai: key, error: 'URL belum dikonfigurasi' });
      throw aiUnavailable();
    }

    const headers: Record<string, string> = {};
    const requestId = currentRequestId();
    if (requestId) headers['X-Request-ID'] = requestId;
    const isForm = body instanceof FormData;
    if (!isForm) headers['Content-Type'] = 'application/json';

    const started = Date.now();
    for (let attempt = 1; attempt <= 2; attempt++) {
      const remaining = TOTAL_BUDGET_MS - (Date.now() - started);
      if (remaining <= 0) break;
      let failure: string;
      try {
        const response = await fetch(`${base}${path}`, {
          method: 'POST',
          headers,
          body: isForm ? body : JSON.stringify(body),
          signal: AbortSignal.timeout(Math.min(this.timeoutMs, remaining)),
        });
        const parsed: any = await response.json().catch(() => null);
        const latencyMs = Date.now() - started;
        logJson('info', { requestId, ai: key, path, status: response.status, latencyMs, attempt });
        if (response.ok && parsed) return { body: parsed, latencyMs };
        if (response.status >= 400 && response.status < 500) {
          throw new AiRejected(response.status, parsed?.detail?.code ?? null);
        }
        failure = `status ${response.status}`;
      } catch (error) {
        if (error instanceof AiRejected) throw error;
        const name = (error as Error).name;
        // Timeout tidak dicoba ulang otomatis.
        if (name === 'TimeoutError' || name === 'AbortError') {
          logJson('error', { requestId, ai: key, path, error: 'timeout' });
          break;
        }
        failure = (error as Error).message;
      }
      logJson('error', { requestId, ai: key, url: `${base}${path}`, error: failure, attempt });
    }
    throw aiUnavailable();
  }
}
