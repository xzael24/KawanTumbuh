import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TokenModule } from '../auth/token.module.js';
import { Child } from '../children/entities/child.entity.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { QuestionnaireItem } from '../questionnaire/entities/questionnaire-item.entity.js';
import { ScreeningModule } from '../screenings/entities/screening-module.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([ScreeningSession, ScreeningModule, Child, MediaAsset, QuestionnaireItem]),
    TokenModule,
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
