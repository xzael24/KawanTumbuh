import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityModule } from '../auth/identity.module.js';
import { TokenModule } from '../auth/token.module.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import { ChildrenController } from './children.controller.js';
import { ChildrenService } from './children.service.js';
import { Child } from './entities/child.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Child, User, ScreeningSession, MediaAsset]), TokenModule, IdentityModule],
  controllers: [ChildrenController],
  providers: [ChildrenService],
  exports: [ChildrenService],
})
export class ChildrenModule {}
