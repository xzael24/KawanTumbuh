import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Konfirmasi ulang pemilik akun: tepat satu dari keduanya. */
export class ConfirmIdentityDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Password wajib diisi' })
  @MaxLength(128)
  password?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Token Google wajib diisi' })
  @MaxLength(4096)
  googleIdToken?: string;
}
