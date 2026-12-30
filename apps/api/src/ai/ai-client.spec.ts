import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiClient, AiRejected } from './ai-client.js';

const env: Record<string, string> = { AI_DYSLEXIA_URL: 'http://ai:8006/', AI_TIMEOUT_MS: '1000' };
const client = () => new AiClient({ get: (key: string) => env[key] } as never);
const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const call = () => client().post('AI_DYSLEXIA_URL', '/score/dyslexia', { level: 1 });

afterEach(() => vi.unstubAllGlobals());

function stub(...results: unknown[]) {
  const fetch = vi.fn();
  for (const result of results) {
    if (result instanceof Error) fetch.mockRejectedValueOnce(result);
    else fetch.mockResolvedValueOnce(result);
  }
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

it('mengirim JSON ke alamat layanan', async () => {
  const fetch = stub(reply(200, { ok: 1 }));
  await expect(call()).resolves.toMatchObject({ body: { ok: 1 } });
  expect(fetch.mock.calls[0][0]).toBe('http://ai:8006/score/dyslexia');
});

describe('coba ulang', () => {
  it('1 kali untuk gagal koneksi dan 5xx', async () => {
    let fetch = stub(new Error('ECONNREFUSED'), reply(200, {}));
    await call();
    expect(fetch).toHaveBeenCalledTimes(2);
    fetch = stub(reply(503, {}), reply(500, {}));
    await expect(call()).rejects.toMatchObject({ code: 'AI_UNAVAILABLE', status: 503 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('tidak untuk 4xx', async () => {
    const fetch = stub(reply(400, { detail: { code: 'AUDIO_NO_VOICE' } }));
    const error = await call().catch((e) => e);
    expect(error).toBeInstanceOf(AiRejected);
    expect(error).toMatchObject({ status: 400, code: 'AUDIO_NO_VOICE' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('tidak untuk timeout', async () => {
    const timeout = Object.assign(new Error('x'), { name: 'TimeoutError' });
    const fetch = stub(timeout);
    await expect(call()).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
