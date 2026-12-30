import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TokenModule } from '../auth/token.module.js';
import { Child } from '../children/entities/child.entity.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { TreatmentAttempt } from './entities/treatment-attempt.entity.js';
import { TreatmentProgram } from './entities/treatment-program.entity.js';
import { TreatmentQuestion } from './entities/treatment-question.entity.js';
import { TreatmentSession } from './entities/treatment-session.entity.js';
import { TreatmentsController } from './treatments.controller.js';
import { TreatmentsService } from './treatments.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Child,
      ScreeningSession,
      TreatmentProgram,
      TreatmentSession,
      TreatmentAttempt,
      TreatmentQuestion,
      MediaAsset,
    ]),
    TokenModule,
  ],
  controllers: [TreatmentsController],
  providers: [TreatmentsService],
})
export class TreatmentsModule {}
