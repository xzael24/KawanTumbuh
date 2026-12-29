import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { imageUpload, type UploadedBinary } from '../common/upload.js';
import { AiService } from './ai.service.js';
import { ChatDto } from './dto/chat.dto.js';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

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
  chat(
    @CurrentUser('sub') userId: string,
    @Body() dto: ChatDto,
  ): Promise<unknown> {
    return this.aiService.chat(userId, dto);
  }
}
