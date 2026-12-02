import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { SocialProvider } from '../entities/social-account.entity.js';

export class SocialLoginDto {
  @IsEnum(SocialProvider)
  provider: SocialProvider;

  /**
   * Token dari provider (Google idToken / Facebook access token).
   * Wajib; server memverifikasi ke provider sebelum membuat sesi.
   */
  @IsString()
  @IsNotEmpty()
  idToken: string;

  /**
   * Kompatibilitas: dikirim mobile lama. Diabaikan; providerUserId
   * diambil dari hasil verifikasi token, bukan dari body client.
   */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  providerUserId?: string;

  /** Wajib jika akun sosial belum pernah ditautkan. Diambil juga dari provider bila ada. */
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  username?: string;
}