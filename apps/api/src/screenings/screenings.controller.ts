import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ModuleType } from '../common/enums.js';
import { audioUpload, imageUpload, type UploadedBinary } from '../common/upload.js';
import { CreateScreeningDto, DyscalculiaDto, DyslexiaDto } from './dto/screening.dto.js';
import { ModulesService } from './modules.service.js';
import { ScreeningsService } from './screenings.service.js';

@Controller()
@UseGuards(JwtAuthGuard)
export class ScreeningsController {
  constructor(
    private readonly screenings: ScreeningsService,
    private readonly modules: ModulesService,
  ) {}

  @Post('children/:childId/screenings')
  create(
    @CurrentUser('sub') userId: string,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Body() dto: CreateScreeningDto,
  ) {
    return this.screenings.create(userId, childId, dto);
  }

  @Get('screenings/:id')
  get(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.screenings.get(userId, id);
  }

  @Post('screenings/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.screenings.cancel(userId, id);
  }

  @Post('screenings/:id/dyscalculia')
  @HttpCode(200)
  dyscalculia(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DyscalculiaDto,
  ) {
    return this.modules.submitDyscalculia(userId, id, dto);
  }

  @Post('screenings/:id/dyslexia')
  @HttpCode(200)
  @UseInterceptors(audioUpload())
  dyslexia(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DyslexiaDto,
    @UploadedFile() file?: UploadedBinary,
  ) {
    return this.modules.submitDyslexia(userId, id, dto, file);
  }

  @Post('screenings/:id/dysgraphia')
  @HttpCode(200)
  @UseInterceptors(imageUpload())
  dysgraphia(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file?: UploadedBinary,
  ) {
    return this.modules.submitDysgraphia(userId, id, file);
  }

  @Post('screenings/:id/modules/:type/retry')
  @HttpCode(200)
  retry(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('type', new ParseEnumPipe(ModuleType)) type: ModuleType,
  ) {
    return this.modules.retry(userId, id, type);
  }
}
