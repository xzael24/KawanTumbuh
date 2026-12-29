/**
 * Menyalakan aplikasi lengkap TANPA database: initialize() hanya membangun metadata entity.
 * Dipakai untuk menguji wiring modul, route, validasi, dan format error.
 */
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { configureApp } from '../../src/common/configure-app.js';

export async function bootApp() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'rahasia-uji';
  process.env.DATABASE_URL = 'postgresql://tidak:dipakai@127.0.0.1:1/kosong';
  vi.spyOn(DataSource.prototype, 'initialize').mockImplementation(async function (this: DataSource) {
    await (this as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();
    Object.defineProperty(this, 'isInitialized', { value: false, configurable: true });
    return this;
  });
  vi.spyOn(DataSource.prototype, 'query').mockRejectedValue(new Error('tanpa database'));

  const { AppModule } = await import('../../src/app.module.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}
