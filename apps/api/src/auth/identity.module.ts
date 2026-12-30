import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity.js';
import { SocialAccount } from './entities/social-account.entity.js';
import { IdentityService } from './identity.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, SocialAccount])],
  providers: [IdentityService],
  exports: [IdentityService],
})
export class IdentityModule {}
