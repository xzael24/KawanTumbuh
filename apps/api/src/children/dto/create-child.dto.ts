import { IsDateString, IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Trim } from '../../common/dto.util.js';
import { Gender } from '../entities/child.entity.js';

export const AVATAR_KEYS = ['avatar_boy', 'avatar_girl'];
export const DATE_MESSAGE = 'Tanggal lahir harus format YYYY-MM-DD';
export const PIN_MESSAGE = 'PIN harus 4 angka';
export const PIN_PATTERN = /^\d{4}$/;

export class CreateChildDto {
  @Trim()
  @MaxLength(100, { message: 'Nama maksimal 100 karakter' })
  @IsNotEmpty({ message: 'Nama anak wajib diisi' })
  name: string;

  @IsEnum(Gender, { message: 'gender harus "male" atau "female"' })
  gender: Gender;

  @IsDateString({ strict: true }, { message: DATE_MESSAGE })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: DATE_MESSAGE })
  dateOfBirth: string;

  @IsString({ message: PIN_MESSAGE })
  @Matches(PIN_PATTERN, { message: PIN_MESSAGE })
  parentPin: string;

  @IsOptional()
  @IsIn(AVATAR_KEYS, { message: 'Avatar tidak dikenal' })
  avatarKey?: string | null;
}
