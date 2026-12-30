import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { entities } from './entities.js';
import { migrations } from './migrations/index.js';

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');

export function buildDataSourceOptions(url: string | undefined): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities,
    migrations,
    synchronize: false,
    uuidExtension: 'pgcrypto',
  };
}

export default new DataSource(buildDataSourceOptions(process.env.DATABASE_URL));
