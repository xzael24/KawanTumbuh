import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { SocialProvider } from '../entities/social-account.entity.js';

export class SocialLoginDto {
  @IsEnum(SocialProvider)
  provider: SocialProvider;

  /**
   * Token dari provider (Google idToken / Facebook access token).
   * Wajib kecuali `code` dikirim (Facebook authorization code flow).
   * Email dan identitas hanya diambil dari hasil verifikasi token ini.
   */
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  idToken?: string;

  /** Authorization code Facebook; server menukarnya menjadi access token. */
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  code?: string;
}
