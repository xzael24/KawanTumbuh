import { IsEmail, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { SocialProvider } from '../entities/social-account.entity.js';

export class SocialLoginDto {
  @IsEnum(SocialProvider)
  provider: SocialProvider;

  /**
   * Token dari provider (Google idToken / Facebook access token).
   * Wajib kecuali `code` dikirim (Facebook authorization code flow).
   * Server memverifikasi ke provider sebelum membuat sesi.
   */
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  idToken?: string;

  /**
   * Authorization code dari Facebook (`response_type=code` WebView flow).
   * Hanya berlaku provider FACEBOOK; server menukar code ke access token
   * via `oauth/access_token` sebelum verifikasi.
   */
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  code?: string;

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