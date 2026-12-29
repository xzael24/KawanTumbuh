import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { Child } from '../children/entities/child.entity.js';
import { OtpCode } from '../auth/entities/otp-code.entity.js';
import { PasswordResetCode } from '../auth/entities/password-reset-code.entity.js';
import { RefreshToken } from '../auth/entities/refresh-token.entity.js';
import { SocialAccount } from '../auth/entities/social-account.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { User } from '../users/entities/user.entity.js';
import { migrations } from './migrations/index.js';

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');

export function buildDataSourceOptions(url: string | undefined): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [User, Child, RefreshToken, SocialAccount, PasswordResetCode, OtpCode, ScreeningSession],
    migrations,
    synchronize: false,
  };
}

export default new DataSource(buildDataSourceOptions(process.env.DATABASE_URL));
