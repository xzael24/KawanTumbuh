import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { HealthController } from './health/health.controller.js';
import { validateEnv } from './common/env.validation.js';
import { entities } from './database/entities.js';
import { migrations } from './database/migrations/index.js';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ChildrenModule } from './children/children.module.js';
import { AccountModule } from './account/account.module.js';
import { StorageModule } from './media/storage.module.js';
import { ScreeningsModule } from './screenings/screenings.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { ArticlesModule } from './articles/articles.js';
import { TreatmentsModule } from './treatments/treatments.module.js';
import { AiModule } from './ai/ai.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      entities,
      synchronize: false,
      uuidExtension: 'pgcrypto',
      migrations,
      migrationsRun: true,
    }),
    UsersModule,
    AuthModule,
    ChildrenModule,
    StorageModule,
    AiModule,
    AccountModule,
    ScreeningsModule,
    ReportsModule,
    TreatmentsModule,
    ArticlesModule,
  ],
  controllers: [AppController, HealthController],
})
export class AppModule {}
