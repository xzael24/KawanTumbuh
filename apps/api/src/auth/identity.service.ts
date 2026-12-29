import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppError } from '../common/app-error.js';
import { verifyPassword } from '../common/crypto.util.js';
import { User } from '../users/entities/user.entity.js';
import type { ConfirmIdentityDto } from './dto/confirm-identity.dto.js';
import { SocialAccount, SocialProvider } from './entities/social-account.entity.js';
import { verifyGoogleIdToken } from './google.js';

const GOOGLE_TOKEN_MAX_AGE_SECONDS = 10 * 60;

/** Dipakai untuk Lupa PIN dan hapus akun. Tidak membuat sesi atau akun apa pun. */
@Injectable()
export class IdentityService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(SocialAccount) private readonly socialAccounts: Repository<SocialAccount>,
  ) {}

  async confirm(userId: string, dto: ConfirmIdentityDto): Promise<void> {
    if (!dto.password === !dto.googleIdToken) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kirim salah satu: password atau konfirmasi Google');
    }

    if (dto.password) {
      const user = await this.users.findOne({ where: { id: userId } });
      if (!user || !verifyPassword(dto.password, user.password)) {
        throw new AppError(400, 'WRONG_PASSWORD', 'Password salah, coba lagi');
      }
      return;
    }

    const identity = await verifyGoogleIdToken(dto.googleIdToken!);
    const fresh = identity && Date.now() / 1000 - identity.iat <= GOOGLE_TOKEN_MAX_AGE_SECONDS;
    const linked =
      fresh &&
      (await this.socialAccounts.exists({
        where: { userId, provider: SocialProvider.GOOGLE, providerUserId: identity.sub },
      }));
    // 400, bukan 401, supaya Flutter tidak mengira sesinya habis.
    if (!linked) {
      throw new AppError(
        400,
        'GOOGLE_CONFIRM_FAILED',
        'Akun Google tidak sesuai atau konfirmasi gagal, coba lagi',
      );
    }
  }
}
