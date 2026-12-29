import { IsNotEmpty, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../common/dto.util.js';

export class UpdateUsernameDto {
  @Trim()
  @MaxLength(50, { message: 'Username maksimal 50 karakter' })
  @IsNotEmpty({ message: 'Username wajib diisi' })
  username: string;
}

export class ChangePasswordDto {
  @IsString({ message: 'Password lama wajib diisi' })
  currentPassword: string;

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @MaxLength(128, { message: 'Password maksimal 128 karakter' })
  newPassword: string;
}

export class ActiveChildDto {
  @IsUUID(undefined, { message: 'childId harus UUID' })
  childId: string;
}
