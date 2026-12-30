import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { imageUpload, type UploadedBinary } from '../common/upload.js';
import { AiService } from './ai.service.js';
import { ChatService } from './chat.service.js';
import { ChatDto } from './dto/chat.dto.js';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly chats: ChatService,
  ) {}

  @Post('dysgraphia')
  @UseInterceptors(imageUpload())
  analyzeDysgraphia(
    @UploadedFile() file?: UploadedBinary,
    @Body('mode') mode?: string,
  ): Promise<unknown> {
    if (!file) {
      throw new BadRequestException('File gambar wajib diunggah');
    }
    return this.aiService.analyzeDysgraphia(file, mode);
  }

  @Post('chat')
  @HttpCode(200)
  chat(@CurrentUser('sub') userId: string, @Body() dto: ChatDto) {
    return this.chats.send(userId, dto);
  }

  @Delete('session/:sessionId')
  @HttpCode(204)
  clearSession(@CurrentUser('sub') userId: string, @Param('sessionId') sessionId: string) {
    return this.chats.clear(userId, sessionId);
  }
}
