import { Body, Controller, Delete, Get, HttpCode, Patch, Put, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ConfirmIdentityDto } from '../auth/dto/confirm-identity.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { JwtPayload } from '../auth/jwt.service.js';
import { UsersService } from '../users/users.service.js';
import { ActiveChildDto, ChangePasswordDto, UpdateUsernameDto } from './account.dto.js';
import { AccountService } from './account.service.js';

@Controller('users/me')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly usersService: UsersService,
  ) {}

  @Get()
  profile(@CurrentUser('sub') userId: string) {
    return this.account.profile(userId);
  }

  @Patch()
  rename(@CurrentUser('sub') userId: string, @Body() dto: UpdateUsernameDto) {
    return this.usersService.rename(userId, dto.username);
  }

  @Patch('password')
  changePassword(@CurrentUser() user: JwtPayload, @Body() dto: ChangePasswordDto) {
    return this.account.changePassword(user.sub, user.sid, dto);
  }

  @Put('active-child')
  setActiveChild(@CurrentUser('sub') userId: string, @Body() dto: ActiveChildDto) {
    return this.account.setActiveChild(userId, dto.childId);
  }

  @Delete()
  @HttpCode(204)
  remove(@CurrentUser('sub') userId: string, @Body() dto: ConfirmIdentityDto) {
    return this.account.deleteAccount(userId, dto);
  }
}
