import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

/** Kunci file selalu disusun server dari id; tidak pernah dari nama atau masukan pengguna. */
export const storageKeys = {
  childDir: (childId: string) => `children/${childId}`,
  sessionDir: (childId: string, sessionId: string) => `children/${childId}/sessions/${sessionId}`,
  handwriting: (childId: string, sessionId: string, assetId: string) =>
    `children/${childId}/sessions/${sessionId}/dysgraphia/${assetId}.jpg`,
  treatmentPhoto: (childId: string, attemptId: string) => `children/${childId}/treatments/${attemptId}.jpg`,
  audio: (assetId: string) => `tmp/${assetId}.wav`,
  worksheet: (level: number, order: number) => `worksheets/dysgraphia/level-${level}/session-${order}.pdf`,
};

/** Penyimpanan di volume lokal; ganti kelas ini untuk pindah ke MinIO. */
@Injectable()
export class StorageService {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>('STORAGE_DIR')?.trim() || './storage');
  }

  private path(key: string): string {
    const full = resolve(this.root, key);
    if (!full.startsWith(this.root + sep)) throw new Error('Kunci file di luar folder penyimpanan');
    return full;
  }

  async put(key: string, data: Buffer): Promise<void> {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  }

  get(key: string): Promise<Buffer> {
    return readFile(this.path(key));
  }

  async exists(key: string): Promise<boolean> {
    return (await this.modifiedAt(key)) !== null;
  }

  async modifiedAt(key: string): Promise<Date | null> {
    return stat(this.path(key)).then(
      (info) => info.mtime,
      () => null,
    );
  }

  /** Menghapus file atau folder; tidak error bila sudah tidak ada. */
  async delete(key: string): Promise<void> {
    await rm(this.path(key), { recursive: true, force: true });
  }

  async list(dir: string): Promise<string[]> {
    return readdir(this.path(dir)).catch(() => []);
  }
}
