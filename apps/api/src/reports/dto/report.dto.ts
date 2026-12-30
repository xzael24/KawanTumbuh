import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional, ValidateNested } from 'class-validator';
import { ModuleType, SessionStatus } from '../../common/enums.js';
import { PaginationDto } from '../../common/pagination.dto.js';

export class AnswerDto {
  @IsInt({ message: 'itemNo harus angka bulat' })
  itemNo: number;

  @IsBoolean({ message: 'answer harus true atau false' })
  answer: boolean;
}

export class CompleteDto {
  @IsArray({ message: 'answers harus berupa daftar' })
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[];
}

export class HistoryQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(SessionStatus, { message: 'status tidak dikenal' })
  status?: SessionStatus;

  @IsOptional()
  @IsEnum(ModuleType, { message: 'type tidak dikenal' })
  type?: ModuleType;
}

export class ProgressQueryDto {
  @IsEnum(ModuleType, { message: 'type harus dyscalculia, dyslexia, atau dysgraphia' })
  type: ModuleType;
}
