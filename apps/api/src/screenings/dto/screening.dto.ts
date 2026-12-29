import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { SessionKind } from '../../common/enums.js';

export class CreateScreeningDto {
  /** Sengaja opsional: tanpa persetujuan dibalas CONSENT_REQUIRED, bukan VALIDATION_ERROR. */
  @IsOptional()
  @IsBoolean({ message: 'consent harus true atau false' })
  consent?: boolean;

  @IsUUID(undefined, { message: 'clientRequestId harus UUID' })
  clientRequestId: string;

  @IsOptional()
  @IsIn(Object.values(SessionKind), { message: 'kind tidak dikenal' })
  kind?: SessionKind;
}

export class TrialDto {
  @IsInt()
  @Min(1)
  @Max(10)
  trialNo: number;

  @IsOptional()
  @IsInt()
  answer?: number | null;

  @IsInt()
  @Min(0)
  @Max(10_000)
  rtMs: number;

  @IsBoolean()
  timedOut: boolean;
}

export class DyscalculiaDto {
  @IsArray({ message: 'trials harus berupa daftar' })
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => TrialDto)
  trials: TrialDto[];
}

export class DyslexiaDto {
  @Type(() => Number)
  @IsIn([1, 2], { message: 'textNo harus 1 atau 2' })
  textNo: 1 | 2;

  /** Hanya dicatat; durasi yang dipakai dihitung dari isi WAV. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationMs?: number;
}
