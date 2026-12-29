import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Child } from '../children/entities/child.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import { TokenModule } from '../auth/token.module.js';
import { AiClient } from './ai-client.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { ChatService } from './chat.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, Child, ScreeningSession]), TokenModule],
  controllers: [AiController],
  providers: [AiService, ChatService, AiClient],
  exports: [AiClient],
})
export class AiModule {}
