import type { MigrationInterface, QueryRunner } from 'typeorm';
import { articles } from '../seeds/articles.js';
import { questionnaireItems } from '../seeds/questionnaire-items.js';
import { recommendations } from '../seeds/recommendations.js';
import { screeningItems } from '../seeds/screening-items.js';
import { treatmentPrograms } from '../seeds/treatment-programs.js';
import { treatmentSessions } from '../seeds/treatment-sessions.js';

/** Properti yang disimpan di kolom jsonb; array biasa akan dikirim driver sebagai array PostgreSQL. */
const JSONB = new Set(['options', 'tips', 'references', 'questionTypes']);

const column = (property: string) => property.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Bank data awal (PRD 8.1). treatment_questions sengaja kosong. */
export class SeedData1798551000000 implements MigrationInterface {
  name = 'SeedData1798551000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await insert(queryRunner, 'questionnaire_items', questionnaireItems);
    await insert(queryRunner, 'screening_items', screeningItems);
    await insert(queryRunner, 'treatment_programs', treatmentPrograms);
    await insert(queryRunner, 'treatment_sessions', treatmentSessions);
    await insert(queryRunner, 'recommendations', recommendations);
    await insert(queryRunner, 'articles', articles);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['articles', 'recommendations', 'treatment_sessions', 'treatment_programs']) {
      await queryRunner.query(`DELETE FROM "${table}"`);
    }
    await queryRunner.query('DELETE FROM "screening_items" WHERE "version" = 1');
    await queryRunner.query('DELETE FROM "questionnaire_items" WHERE "version" = 1');
  }
}

async function insert(queryRunner: QueryRunner, table: string, rows: readonly object[]): Promise<void> {
  for (const row of rows) {
    const entries = Object.entries(row);
    const columns = entries.map(([key]) => `"${column(key)}"`).join(', ');
    const placeholders = entries.map((_, i) => `$${i + 1}`).join(', ');
    const values = entries.map(([key, value]) => (JSONB.has(key) && value !== null ? JSON.stringify(value) : value));
    await queryRunner.query(`INSERT INTO "${table}" (${columns}) VALUES (${placeholders})`, values);
  }
}
