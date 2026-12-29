import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ChildrenService } from './children.service.js';
import { CreateChildDto } from './dto/create-child.dto.js';
import { ResetPinDto, SetPinDto, VerifyPinDto } from './dto/pin.dto.js';
import { UpdateChildDto } from './dto/update-child.dto.js';

@Controller('children')
@UseGuards(JwtAuthGuard)
export class ChildrenController {
  constructor(private readonly childrenService: ChildrenService) {}

  @Post()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateChildDto) {
    return this.childrenService.create(userId, dto);
  }

  @Get()
  findAll(@CurrentUser('sub') userId: string) {
    return this.childrenService.list(userId);
  }

  @Get(':id')
  findOne(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.childrenService.get(userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChildDto,
  ) {
    return this.childrenService.update(userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.childrenService.remove(userId, id);
  }

  @Put(':id/pin')
  @HttpCode(204)
  setPin(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SetPinDto) {
    return this.childrenService.setPin(userId, id, dto);
  }

  @Post(':id/pin/verify')
  @HttpCode(204)
  verifyPin(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: VerifyPinDto) {
    return this.childrenService.verifyPin(userId, id, dto.pin);
  }

  @Post(':id/pin/reset')
  @HttpCode(204)
  resetPin(@CurrentUser('sub') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ResetPinDto) {
    return this.childrenService.resetPin(userId, id, dto);
  }
}
