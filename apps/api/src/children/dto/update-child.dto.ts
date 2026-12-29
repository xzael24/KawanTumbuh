import { IsDateString, IsEnum, IsIn, IsNotEmpty, IsOptional, Matches, MaxLength, ValidateIf } from 'class-validator';
import { Trim } from '../../common/dto.util.js';
import { Gender } from '../entities/child.entity.js';
import { AVATAR_KEYS, DATE_MESSAGE } from './create-child.dto.js';

export class UpdateChildDto {
  @ValidateIf((_o, value) => value !== undefined)
  @Trim()
  @MaxLength(100, { message: 'Nama maksimal 100 karakter' })
  @IsNotEmpty({ message: 'Nama anak wajib diisi' })
  name?: string;

  @ValidateIf((_o, value) => value !== undefined)
  @IsEnum(Gender, { message: 'gender harus "male" atau "female"' })
  gender?: Gender;

  @ValidateIf((_o, value) => value !== undefined)
  @IsDateString({ strict: true }, { message: DATE_MESSAGE })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: DATE_MESSAGE })
  dateOfBirth?: string;

  /** null mengembalikan avatar bawaan. */
  @IsOptional()
  @IsIn(AVATAR_KEYS, { message: 'Avatar tidak dikenal' })
  avatarKey?: string | null;
}
