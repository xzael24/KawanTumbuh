import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Gender } from '../entities/child.entity.js';

export class UpdateChildDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  photo?: string | null;

  @IsOptional()
  @IsString()
  @Length(4, 4, { message: 'PIN harus tepat 4 digit' })
  @Matches(/^\d{4}$/, { message: 'PIN harus 4 angka' })
  parentPin?: string | null;
}