import { Module } from '@nestjs/common';
import { TokenModule } from '../auth/token.module.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

@Module({
  imports: [TokenModule],
  controllers: [AiController],
  providers: [AiService],
})
export class AiModule {}
