import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RefreshToken } from '../auth/entities/refresh-token.entity.js';
import { SocialAccount } from '../auth/entities/social-account.entity.js';
import { IdentityModule } from '../auth/identity.module.js';
import { TokenModule } from '../auth/token.module.js';
import { Child } from '../children/entities/child.entity.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import { UsersModule } from '../users/users.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Child, ScreeningSession, SocialAccount, RefreshToken, MediaAsset]),
    TokenModule,
    IdentityModule,
    UsersModule,
  ],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
