import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiService, type UploadedImageFile } from './ai.service.js';

describe('AiService', () => {
  const env: Record<string, string | undefined> = {
    AI_DYSGRAPHIA_URL: 'http://ai-dysgraphia:8002/',
    AI_CHATBOT_URL: 'http://ai-chatbot:8007/',
    AI_TIMEOUT_MS: '5000',
  };

  let configService: ConfigService;
  let service: AiService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    configService = {
      get: vi.fn((key: string) => env[key]),
    } as unknown as ConfigService;
    service = new AiService(configService);
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forwards multipart image and optional mode to dysgraphia service', async () => {
    const upstream = { label: 'Rendah Potensi Disgrafia', decisionThreshold: 0.6 };
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(upstream),
    });

    const file: UploadedImageFile = {
      buffer: Buffer.from('fake-image'),
      mimetype: 'image/png',
      originalname: 'sample.png',
    };

    const result = await service.analyzeDysgraphia(file, 'page');

    expect(result).toEqual(upstream);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://ai-dysgraphia:8002/analyze/dysgraphia');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    const form = init.body as FormData;
    expect(form.get('mode')).toBe('page');
    expect(form.get('image')).toBeTruthy();
  });

  it('prefixes session_id with userId when forwarding chat request', async () => {
    const upstream = { reply: 'Halo!', session_id: 'user-1:abc', mode: 'rag_fallback' };
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(upstream),
    });

    const result = await service.chat('user-1', {
      message: 'Apa itu disgrafia?',
      session_id: 'abc',
      user_context: { childAge: 8 },
    });

    expect(result).toEqual(upstream);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://ai-chatbot:8007/chat');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      message: 'Apa itu disgrafia?',
      session_id: 'user-1:abc',
      user_context: { childAge: 8 },
    });
  });

  it('propagates upstream HTTP error status', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 422,
      json: vi.fn().mockResolvedValue({ detail: 'Invalid image' }),
    });

    const file: UploadedImageFile = {
      buffer: Buffer.from('bad'),
      mimetype: 'image/png',
      originalname: 'bad.png',
    };

    await expect(service.analyzeDysgraphia(file)).rejects.toBeInstanceOf(
      HttpException,
    );
  });

  it('throws GatewayTimeoutException on timeout', async () => {
    const timeoutErr = new Error('The operation timed out.');
    timeoutErr.name = 'TimeoutError';
    fetchMock.mockRejectedValue(timeoutErr);

    await expect(
      service.chat('user-1', { message: 'Halo' }),
    ).rejects.toBeInstanceOf(GatewayTimeoutException);
  });

  it('throws BadGatewayException on network error', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(
      service.chat('user-1', { message: 'Halo' }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('throws ServiceUnavailableException when URL env is missing', async () => {
    const emptyConfig = {
      get: vi.fn(() => undefined),
    } as unknown as ConfigService;
    const localService = new AiService(emptyConfig);

    await expect(
      localService.chat('user-1', { message: 'Halo' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
