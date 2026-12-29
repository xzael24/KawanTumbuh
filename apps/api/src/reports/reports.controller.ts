import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { QuestionnaireItem } from '../questionnaire/entities/questionnaire-item.entity.js';
import { CompleteDto, HistoryQueryDto, ProgressQueryDto } from './dto/report.dto.js';
import { ReportsService } from './reports.service.js';

@Controller()
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    @InjectRepository(QuestionnaireItem) private readonly items: Repository<QuestionnaireItem>,
  ) {}

  @Get('questionnaire/items')
  questionnaire() {
    return this.reports.questionnaireItems(this.items);
  }

  @Post('screenings/:id/complete')
  @HttpCode(200)
  complete(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteDto,
  ) {
    return this.reports.complete(userId, id, dto.answers);
  }

  @Get('screenings/:id/report')
  report(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.report(userId, id);
  }

  @Get('children/:childId/screenings')
  history(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query() query: HistoryQueryDto,
  ) {
    return this.reports.history(userId, childId, query);
  }

  @Get('children/:childId/progress')
  progress(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Query() query: ProgressQueryDto,
  ) {
    return this.reports.progress(userId, childId, query.type);
  }

  @Get('media/:id')
  async media(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    const { data, mimeType } = await this.reports.photo(userId, id);
    return new StreamableFile(data, { type: mimeType });
  }
}
