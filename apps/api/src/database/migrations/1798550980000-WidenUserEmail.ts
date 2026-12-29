import type { MigrationInterface, QueryRunner } from 'typeorm';

export class WidenUserEmail1798550980000 implements MigrationInterface {
  name = 'WidenUserEmail1798550980000';
  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "users" ALTER COLUMN "email" TYPE character varying(255)');
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "users" ALTER COLUMN "email" TYPE character varying(50)');
  }
}
