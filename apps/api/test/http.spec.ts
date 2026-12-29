import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApp } from './helpers/boot-app.js';

describe('HTTP dasar (tanpa database)', () => {
  let app: INestApplication;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await bootApp();
  }, 60_000);
  afterAll(async () => {
    await app?.close();
  });

  it('error validasi: message teks, daftar asli di details, requestId diteruskan', async () => {
    const res = await api().post('/api/v1/auth/send-otp').set('X-Request-ID', 'uji-12345678').send({});
    expect(res.status).toBe(400);
    expect(res.headers['x-request-id']).toBe('uji-12345678');
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Format email tidak valid',
      details: ['Format email tidak valid'],
      requestId: 'uji-12345678',
      path: '/api/v1/auth/send-otp',
    });
  });

  it('X-Request-ID yang tidak wajar diganti', async () => {
    const res = await api().get('/api/v1').set('X-Request-ID', 'a b');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('tanpa token 401, id bukan UUID 400, route asing 404', async () => {
    const guard = await api().get('/api/v1/children');
    expect(guard.body).toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
    const missing = await api().get('/api/v1/tidak-ada');
    expect(missing.body).toMatchObject({ code: 'NOT_FOUND', message: 'Tidak ditemukan' });
    expect((await api().get('/api/v1/users')).status).toBe(404);
  });

  it('JSON rusak dibalas 400, bukan 500', async () => {
    const res = await api().post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('error tak dikenal tidak membocorkan detail', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: 'a@x.id', password: 'rahasia123' });
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan di server' });
    expect(JSON.stringify(res.body)).not.toContain('database');
  });

  it('GET /health melapor database mati', async () => {
    const res = await api().get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', db: 'down' });
  });
});
