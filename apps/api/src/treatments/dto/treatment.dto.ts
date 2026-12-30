import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CompleteSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  package?: string | null;

  @IsISO8601({ strict: true }, { message: 'startedAt harus tanggal ISO 8601' })
  startedAt: string;

  @Type(() => Number)
  @IsInt({ message: 'durationSec harus angka bulat' })
  @Min(0)
  @Max(86_400)
  durationSec: number;

  // Wajib untuk disleksia dan diskalkulia; diabaikan untuk disgrafia.
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'correct harus angka bulat' })
  @Min(0)
  correct?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'total harus angka bulat' })
  @Min(1, { message: 'total minimal 1' })
  @Max(50, { message: 'total maksimal 50' })
  total?: number;
}

export class SessionQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  package?: string;
}
