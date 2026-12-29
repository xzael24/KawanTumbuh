import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { IdentityService } from '../auth/identity.service.js';
import { AppError } from '../common/app-error.js';
import { hashPassword, verifyPassword } from '../common/crypto.util.js';
import { SessionStatus } from '../common/enums.js';
import { jakartaDate } from '../common/time.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { planChildFileRemoval } from '../media/media-files.js';
import { StorageService } from '../media/storage.service.js';
import { ageInMonths, levelForAge } from '../scoring/age.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import type { CreateChildDto } from './dto/create-child.dto.js';
import type { ResetPinDto, SetPinDto } from './dto/pin.dto.js';
import type { UpdateChildDto } from './dto/update-child.dto.js';
import { Child, Gender } from './entities/child.entity.js';

const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCK_MS = 15 * 60 * 1000;

export const childNotFound = () => new AppError(404, 'NOT_FOUND', 'Profil anak tidak ditemukan');

export interface ChildView {
  id: string;
  name: string;
  gender: Gender;
  dateOfBirth: string;
  ageYears: number;
  ageMonths: number;
  level: number | null;
  avatarKey: string | null;
  hasPin: boolean;
  hasCompletedScreening: boolean;
}

function assertAge(dateOfBirth: string): void {
  const today = jakartaDate();
  if (dateOfBirth > today) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Tanggal lahir tidak boleh melebihi hari ini');
  }
  if (levelForAge(ageInMonths(dateOfBirth, today)) === null) {
    throw new AppError(422, 'CHILD_OUT_OF_RANGE', 'Umur anak harus 6 sampai 13 tahun');
  }
}

@Injectable()
export class ChildrenService {
  constructor(
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(ScreeningSession) private readonly sessions: Repository<ScreeningSession>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly identity: IdentityService,
    @InjectRepository(MediaAsset) private readonly media: Repository<MediaAsset>,
    private readonly storage: StorageService,
  ) {}

  async create(userId: string, dto: CreateChildDto): Promise<ChildView> {
    assertAge(dto.dateOfBirth);
    const child = await this.children.save(
      this.children.create({
        userId,
        name: dto.name,
        gender: dto.gender,
        dateOfBirth: dto.dateOfBirth,
        avatarKey: dto.avatarKey ?? null,
        parentPinHash: hashPassword(dto.parentPin),
        pinFailedCount: 0,
        pinLockedUntil: null,
      }),
    );
    // Anak baru langsung menjadi anak aktif.
    await this.users.update({ id: userId }, { activeChildId: child.id });
    return this.view(child);
  }

  async list(userId: string): Promise<{ items: ChildView[]; total: number }> {
    const children = await this.children.find({ where: { userId }, order: { createdAt: 'DESC' } });
    const items = await Promise.all(children.map((child) => this.view(child)));
    return { items, total: items.length };
  }

  /** Satu-satunya pintu mengambil anak: selalu difilter pemilik. */
  async findOwned(userId: string, id: string): Promise<Child> {
    const child = await this.children.findOne({ where: { id, userId } });
    if (!child) throw childNotFound();
    return child;
  }

  async get(userId: string, id: string): Promise<ChildView> {
    return this.view(await this.findOwned(userId, id));
  }

  async update(userId: string, id: string, dto: UpdateChildDto): Promise<ChildView> {
    const child = await this.findOwned(userId, id);
    // Umur hanya diperiksa bila tanggal lahir dikirim, supaya anak 14 tahun tetap bisa diubah namanya.
    if (dto.dateOfBirth !== undefined) assertAge(dto.dateOfBirth);

    const changes: Partial<Pick<Child, 'name' | 'gender' | 'dateOfBirth' | 'avatarKey'>> = {};
    if (dto.name !== undefined) changes.name = dto.name;
    if (dto.gender !== undefined) changes.gender = dto.gender;
    if (dto.dateOfBirth !== undefined) changes.dateOfBirth = dto.dateOfBirth;
    if (dto.avatarKey !== undefined) changes.avatarKey = dto.avatarKey;
    if (Object.keys(changes).length > 0) await this.children.update({ id, userId }, changes);

    return this.view(Object.assign(child, changes));
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    // Baris database dihapus dulu, baru filenya.
    const removeFiles = await planChildFileRemoval(this.media, this.storage, id);
    await this.dataSource.transaction(async (manager) => {
      const children = manager.getRepository(Child);
      const child = await children.findOne({ where: { id, userId }, lock: { mode: 'pessimistic_write' } });
      if (!child) throw childNotFound();

      const running = await manager
        .getRepository(ScreeningSession)
        .findOne({ where: { childId: id, status: SessionStatus.IN_PROGRESS } });
      if (running && running.expiresAt.getTime() > Date.now()) {
        throw new AppError(409, 'SESSION_IN_PROGRESS', 'Selesaikan atau batalkan sesi terlebih dahulu', {
          sessionId: running.id,
        });
      }

      const users = manager.getRepository(User);
      const user = await users.findOne({ where: { id: userId } });
      await children.delete({ id, userId });
      if (user?.activeChildId === id || user?.activeChildId === null) {
        const next = await children.findOne({ where: { userId }, order: { createdAt: 'DESC' } });
        await users.update({ id: userId }, { activeChildId: next?.id ?? null });
      }
    });
    await removeFiles();
  }

  async setPin(userId: string, id: string, dto: SetPinDto): Promise<void> {
    await this.withPinLock(userId, id, (child) => {
      if (child.parentPinHash && !(dto.currentPin && verifyPassword(dto.currentPin, child.parentPinHash))) {
        return null;
      }
      return { parentPinHash: hashPassword(dto.newPin) };
    });
  }

  async verifyPin(userId: string, id: string, pin: string): Promise<void> {
    await this.withPinLock(userId, id, (child) =>
      child.parentPinHash && verifyPassword(pin, child.parentPinHash) ? {} : null,
    );
  }

  /** Lupa PIN: tetap bisa saat terkunci, dan membuka kunci. */
  async resetPin(userId: string, id: string, dto: ResetPinDto): Promise<void> {
    await this.findOwned(userId, id);
    await this.identity.confirm(userId, dto);
    await this.children.update(
      { id, userId },
      { parentPinHash: hashPassword(dto.newPin), pinFailedCount: 0, pinLockedUntil: null },
    );
  }

  /**
   * Menjalankan pengecekan PIN dengan baris anak terkunci, supaya percobaan bersamaan
   * tidak melewati batas. `attempt` mengembalikan null bila PIN salah.
   */
  private async withPinLock(
    userId: string,
    id: string,
    attempt: (child: Child) => Partial<Pick<Child, 'parentPinHash'>> | null,
  ): Promise<void> {
    // Error dilempar setelah transaksi, supaya hitungan salah tidak ikut di-rollback.
    const failure = await this.dataSource.transaction(async (manager) => {
      const children = manager.getRepository(Child);
      const child = await children.findOne({ where: { id, userId }, lock: { mode: 'pessimistic_write' } });
      if (!child) return childNotFound();

      const now = Date.now();
      const locked = (until: Date) =>
        new AppError(429, 'PIN_LOCKED', 'PIN terkunci, coba lagi nanti', { lockedUntil: until.toISOString() });
      if (child.pinLockedUntil && child.pinLockedUntil.getTime() > now) return locked(child.pinLockedUntil);

      const changes = attempt(child);
      if (changes) {
        await children.update({ id }, { ...changes, pinFailedCount: 0, pinLockedUntil: null });
        return null;
      }

      // Setelah masa kunci lewat, hitungan mulai dari nol.
      const failed = (child.pinLockedUntil ? 0 : child.pinFailedCount) + 1;
      const until = failed >= PIN_MAX_ATTEMPTS ? new Date(now + PIN_LOCK_MS) : null;
      await children.update({ id }, { pinFailedCount: failed, pinLockedUntil: until });
      return until ? locked(until) : new AppError(400, 'WRONG_PIN', 'PIN salah, coba lagi');
    });
    if (failure) throw failure;
  }

  private async view(child: Child): Promise<ChildView> {
    const months = ageInMonths(child.dateOfBirth, jakartaDate());
    return {
      id: child.id,
      name: child.name,
      gender: child.gender,
      dateOfBirth: child.dateOfBirth,
      ageYears: Math.floor(months / 12),
      ageMonths: months,
      level: levelForAge(months),
      avatarKey: child.avatarKey,
      hasPin: child.parentPinHash !== null,
      hasCompletedScreening: await this.sessions.exists({
        where: { childId: child.id, status: SessionStatus.COMPLETED },
      }),
    };
  }
}
