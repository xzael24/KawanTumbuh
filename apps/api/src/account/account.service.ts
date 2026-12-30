import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import type { ConfirmIdentityDto } from '../auth/dto/confirm-identity.dto.js';
import { RefreshToken } from '../auth/entities/refresh-token.entity.js';
import { SocialAccount, SocialProvider } from '../auth/entities/social-account.entity.js';
import { IdentityService } from '../auth/identity.service.js';
import { childNotFound } from '../children/children.service.js';
import { Child } from '../children/entities/child.entity.js';
import { AppError } from '../common/app-error.js';
import { hashPassword, verifyPassword } from '../common/crypto.util.js';
import { SessionStatus } from '../common/enums.js';
import { jakartaDate } from '../common/time.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { planChildFileRemoval } from '../media/media-files.js';
import { StorageService } from '../media/storage.service.js';
import { ageInMonths, levelForAge, MAX_AGE_MONTHS } from '../scoring/age.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import type { ChangePasswordDto } from './account.dto.js';

export type NextStep = 'add_child' | 'screening' | 'home';

@Injectable()
export class AccountService {
  constructor(
    private readonly usersService: UsersService,
    private readonly identity: IdentityService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Child) private readonly children: Repository<Child>,
    @InjectRepository(ScreeningSession) private readonly sessions: Repository<ScreeningSession>,
    @InjectRepository(SocialAccount) private readonly socialAccounts: Repository<SocialAccount>,
    @InjectRepository(RefreshToken) private readonly refreshTokens: Repository<RefreshToken>,
    @InjectRepository(MediaAsset) private readonly media: Repository<MediaAsset>,
    private readonly storage: StorageService,
  ) {}

  async profile(userId: string) {
    const user = await this.usersService.findById(userId);
    const children = await this.children.find({ where: { userId }, order: { createdAt: 'DESC' } });
    const today = jakartaDate();

    let active = children.find((child) => child.id === user.activeChildId);
    if (!active && children.length > 0) {
      active = children[0];
      await this.users.update({ id: userId }, { activeChildId: active.id });
    }

    let nextStep: NextStep = 'add_child';
    if (active) {
      const done = await this.sessions.exists({
        where: { childId: active.id, status: SessionStatus.COMPLETED },
      });
      // Umur di luar batas tidak bisa skrining, jadi jangan terjebak di Ikhtisar Asesmen.
      const tooOld = ageInMonths(active.dateOfBirth, today) > MAX_AGE_MONTHS;
      nextStep = done || tooOld ? 'home' : 'screening';
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      createdAt: user.created_at,
      activeChildId: active?.id ?? null,
      nextStep,
      googleLinked: await this.socialAccounts.exists({
        where: { userId, provider: SocialProvider.GOOGLE },
      }),
      children: children.map((child) => ({
        id: child.id,
        name: child.name,
        level: levelForAge(ageInMonths(child.dateOfBirth, today)),
        avatarKey: child.avatarKey,
        hasPin: child.parentPinHash !== null,
      })),
    };
  }

  /** Sesi perangkat ini (sid) dipertahankan; token lama tanpa sid mencabut semuanya. */
  async changePassword(userId: string, sid: string | undefined, dto: ChangePasswordDto) {
    const user = await this.usersService.findById(userId);
    if (!verifyPassword(dto.currentPassword, user.password)) {
      throw new AppError(400, 'WRONG_PASSWORD', 'Password lama tidak sesuai');
    }
    await this.users.update({ id: userId }, { password: hashPassword(dto.newPassword) });
    await this.refreshTokens.update(
      { userId, revokedAt: IsNull(), ...(sid ? { id: Not(sid) } : {}) },
      { revokedAt: new Date() },
    );
    await this.refreshTokens.update({ userId, rotatedAt: Not(IsNull()) }, { rotatedAt: null });
    return { success: true };
  }

  async setActiveChild(userId: string, childId: string) {
    if (!(await this.children.exists({ where: { id: childId, userId } }))) throw childNotFound();
    await this.users.update({ id: userId }, { activeChildId: childId });
    return { activeChildId: childId };
  }

  async deleteAccount(userId: string, dto: ConfirmIdentityDto): Promise<void> {
    await this.identity.confirm(userId, dto);
    const children = await this.children.find({ where: { userId } });
    const removals = await Promise.all(
      children.map((child) => planChildFileRemoval(this.media, this.storage, child.id)),
    );
    // Anak, sesi, progres, dan token ikut terhapus lewat ON DELETE CASCADE.
    await this.users.delete({ id: userId });
    for (const removeFiles of removals) await removeFiles();
  }
}
