import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ModuleType } from '../common/enums.js';
import { PaginationDto } from '../common/pagination.dto.js';
import { imageUpload, type UploadedBinary } from '../common/upload.js';
import { CompleteSessionDto, SessionQueryDto } from './dto/treatment.dto.js';
import { TreatmentsService } from './treatments.service.js';

const type = () => Param('type', new ParseEnumPipe(ModuleType));

@Controller('children/:childId')
@UseGuards(JwtAuthGuard)
export class TreatmentsController {
  constructor(private readonly treatments: TreatmentsService) {}

  @Get('treatments')
  overview(@CurrentUser('sub') userId: string, @Param('childId', ParseUUIDPipe) childId: string) {
    return this.treatments.overview(userId, childId);
  }

  @Get('treatment-history')
  history(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query() query: PaginationDto,
  ) {
    return this.treatments.history(userId, childId, query);
  }

  @Get('treatments/dysgraphia/sessions/:order/worksheet')
  async worksheet(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Param('order', ParseIntPipe) order: number,
  ) {
    const file = await this.treatments.worksheet(userId, childId, order);
    return new StreamableFile(file, { type: 'application/pdf' });
  }

  @Get('treatments/:type')
  detail(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @type() program: ModuleType,
  ) {
    return this.treatments.detail(userId, childId, program);
  }

  @Get('treatments/:type/history')
  programHistory(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @type() program: ModuleType,
  ) {
    return this.treatments.programHistory(userId, childId, program);
  }

  @Get('treatments/:type/sessions/:order')
  content(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @type() program: ModuleType,
    @Param('order', ParseIntPipe) order: number,
    @Query() query: SessionQueryDto,
  ) {
    return this.treatments.content(userId, childId, program, order, query.package);
  }

  @Post('treatments/:type/sessions/:order/complete')
  @UseInterceptors(imageUpload())
  complete(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @type() program: ModuleType,
    @Param('order', ParseIntPipe) order: number,
    @Body() dto: CompleteSessionDto,
    @UploadedFile() file?: UploadedBinary,
  ) {
    return this.treatments.complete(userId, childId, program, order, dto, file);
  }
}
