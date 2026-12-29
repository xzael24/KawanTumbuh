import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AiService, type UploadedImageFile } from './ai.service.js';
import { ChatDto } from './dto/chat.dto.js';

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('dysgraphia')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: MAX_UPLOAD_BYTES },
    }),
  )
  analyzeDysgraphia(
    @UploadedFile() file?: UploadedImageFile,
    @Body('mode') mode?: string,
  ): Promise<unknown> {
    if (!file) {
      throw new BadRequestException('File gambar wajib diunggah');
    }
    return this.aiService.analyzeDysgraphia(file, mode);
  }

  @Post('chat')
  chat(
    @CurrentUser('sub') userId: string,
    @Body() dto: ChatDto,
  ): Promise<unknown> {
    return this.aiService.chat(userId, dto);
  }
}
