import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Child } from '../children/entities/child.entity.js';
import { logJson } from '../common/log.js';
import { StorageService } from '../media/storage.service.js';
import { SESSION_TTL_MS } from '../scoring/constants.js';
import { ScreeningSession } from './entities/screening-session.entity.js';
import { ScreeningsService } from './screenings.service.js';

const INTERVAL_MS = 15 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tiap 15 menit: sesi hangus, rekaman lama, dan folder yang barisnya sudah tidak ada. */
@Injectable()
export class CleanupService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly screenings: ScreeningsService,
    private readonly storage: StorageService,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(ScreeningSession) private readonly sessions: Repository<ScreeningSession>,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.run(), INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async run(): Promise<void> {
    try {
      const expired = await this.screenings.purgeExpired();
      await this.removeOldAudio();
      await this.removeOrphans();
      if (expired) logJson('info', { job: 'cleanup', expired });
    } catch (error) {
      logJson('error', { job: 'cleanup', error: (error as Error).message });
    }
  }

  private async removeOldAudio(): Promise<void> {
    for (const name of await this.storage.list('tmp')) {
      const modified = await this.storage.modifiedAt(`tmp/${name}`);
      if (modified && Date.now() - modified.getTime() > SESSION_TTL_MS) await this.storage.delete(`tmp/${name}`);
    }
  }

  private async removeOrphans(): Promise<void> {
    for (const childId of (await this.storage.list('children')).filter((name) => UUID.test(name))) {
      if (!(await this.children.exists({ where: { id: childId } }))) {
        await this.storage.delete(`children/${childId}`);
        continue;
      }
      const dir = `children/${childId}/sessions`;
      for (const id of (await this.storage.list(dir)).filter((name) => UUID.test(name))) {
        if (!(await this.sessions.exists({ where: { id } }))) await this.storage.delete(`${dir}/${id}`);
      }
    }
  }
}
