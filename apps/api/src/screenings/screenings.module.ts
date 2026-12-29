import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module.js';
import { TokenModule } from '../auth/token.module.js';
import { Child } from '../children/entities/child.entity.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { CleanupService } from './cleanup.service.js';
import { DyscalculiaTrial } from './entities/dyscalculia-trial.entity.js';
import { ScreeningModule } from './entities/screening-module.entity.js';
import { ScreeningSession } from './entities/screening-session.entity.js';
import { ModulesService } from './modules.service.js';
import { ScreeningsController } from './screenings.controller.js';
import { ScreeningsService } from './screenings.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([ScreeningSession, ScreeningModule, DyscalculiaTrial, MediaAsset, Child]),
    TokenModule,
    AiModule,
  ],
  controllers: [ScreeningsController],
  providers: [ScreeningsService, ModulesService, CleanupService],
})
export class ScreeningsModule {}
