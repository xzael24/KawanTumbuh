import type { MigrationInterface, QueryRunner } from 'typeorm';
import { hashPassword } from '../../common/crypto.util.js';

/**
 * Skema PRD bagian 8. Disusun dari hasil migration:generate, lalu diubah:
 * enum bersama dibuat sekali, kolom waktu diubah tipenya (bukan DROP lalu ADD),
 * dan data lama dipindahkan. down() tidak bisa mengembalikan PIN polos maupun photo.
 */
export class BackendSchema1798550990000 implements MigrationInterface {
  name = 'BackendSchema1798550990000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');

    await queryRunner.query(`CREATE TYPE "public"."article_category" AS ENUM('pola_asuh', 'disleksia', 'disgrafia', 'diskalkulia')`);
    await queryRunner.query(`CREATE TABLE "articles" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "slug" character varying(150) NOT NULL, "title" character varying(200) NOT NULL, "category" "public"."article_category" NOT NULL, "published_at" TIMESTAMP WITH TIME ZONE NOT NULL, "image_url" character varying(500), "summary" text NOT NULL, "wikipedia_title" character varying(255), "intro" text, "tips" jsonb NOT NULL DEFAULT '[]', "body" text, "references" jsonb NOT NULL DEFAULT '[]', "is_published" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_1123ff6815c5b8fec0ba9fec370" UNIQUE ("slug"), CONSTRAINT "PK_0a6e2c450d83e0b6052c2793334" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_articles_category" ON "articles"  ("category", "published_at") `);
    await queryRunner.query(`CREATE TYPE "public"."session_kind" AS ENUM('initial', 'rescreen', 'evaluation')`);
    await queryRunner.query(`CREATE TYPE "public"."session_status" AS ENUM('in_progress', 'completed')`);
    await queryRunner.query(`CREATE TABLE "screening_sessions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "child_id" uuid NOT NULL, "kind" "public"."session_kind" NOT NULL, "status" "public"."session_status" NOT NULL, "consent_at" TIMESTAMP WITH TIME ZONE NOT NULL, "child_age_months" integer NOT NULL, "level" integer NOT NULL, "questionnaire_version" integer NOT NULL, "client_request_id" uuid NOT NULL, "stimulus" jsonb NOT NULL, "report" jsonb, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "completed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_screening_sessions_request" UNIQUE ("user_id", "client_request_id"), CONSTRAINT "CHK_screening_sessions_level" CHECK ("level" BETWEEN 1 AND 3), CONSTRAINT "PK_cce3aff99f7b46186c7b6fd054c" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_screening_sessions_history" ON "screening_sessions"  ("child_id", "completed_at") `);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_screening_sessions_running" ON "screening_sessions"  ("child_id") WHERE "status" = 'in_progress'`);
    await queryRunner.query(`CREATE TYPE "public"."module_type" AS ENUM('dyscalculia', 'dyslexia', 'dysgraphia')`);
    await queryRunner.query(`CREATE TYPE "public"."module_status" AS ENUM('pending', 'processing', 'scored', 'needs_retry', 'failed')`);
    await queryRunner.query(`CREATE TYPE "public"."risk_status" AS ENUM('RISIKO_RENDAH', 'BERISIKO')`);
    await queryRunner.query(`CREATE TABLE "screening_modules" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "session_id" uuid NOT NULL, "type" "public"."module_type" NOT NULL, "sort_order" integer NOT NULL, "status" "public"."module_status" NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "test_score" numeric(5,2), "questionnaire_score" numeric(5,2), "final_score" smallint, "risk_status" "public"."risk_status", "rule_version" character varying(50), "triggered_count" integer, "indicator_total" integer, "confidence" numeric(5,2), "metrics" jsonb, "indications" jsonb, "notes" jsonb, "engine_version" character varying(50), "ai_raw" jsonb, "ai_latency_ms" integer, "error_code" character varying(50), "submitted_at" TIMESTAMP WITH TIME ZONE, "scored_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_screening_modules_type" UNIQUE ("session_id", "type"), CONSTRAINT "CHK_screening_modules_final_pair" CHECK (("final_score" IS NULL) = ("risk_status" IS NULL)), CONSTRAINT "CHK_screening_modules_final_score" CHECK ("final_score" BETWEEN 0 AND 100), CONSTRAINT "CHK_screening_modules_questionnaire_score" CHECK ("questionnaire_score" BETWEEN 0 AND 100), CONSTRAINT "CHK_screening_modules_test_score" CHECK ("test_score" BETWEEN 0 AND 100), CONSTRAINT "PK_048fc1009428353ff30877510a1" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "treatment_sessions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "program_type" "public"."module_type" NOT NULL, "level" integer NOT NULL, "sort_order" integer NOT NULL, "title" character varying(150) NOT NULL, "goal" text, "question_types" jsonb NOT NULL, "question_count" integer NOT NULL, CONSTRAINT "UQ_treatment_sessions_order" UNIQUE ("program_type", "level", "sort_order"), CONSTRAINT "CHK_treatment_sessions_order" CHECK ("sort_order" BETWEEN 1 AND 7), CONSTRAINT "CHK_treatment_sessions_level" CHECK ("level" BETWEEN 1 AND 3), CONSTRAINT "PK_f301891fd97dab91f2c0fe18614" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "treatment_attempts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "child_id" uuid NOT NULL, "treatment_session_id" uuid NOT NULL, "package" character varying(10), "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "completed_at" TIMESTAMP WITH TIME ZONE NOT NULL, "duration_sec" integer NOT NULL, "correct" integer, "total" integer, "score" numeric(5,2), "stars" smallint, CONSTRAINT "UQ_treatment_attempts_start" UNIQUE ("child_id", "treatment_session_id", "started_at"), CONSTRAINT "CHK_treatment_attempts_stars" CHECK ("stars" BETWEEN 0 AND 3), CONSTRAINT "PK_7c011e5327f9eb37121b29cae10" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TYPE "public"."media_kind" AS ENUM('audio', 'handwriting_image', 'treatment_image')`);
    await queryRunner.query(`CREATE TYPE "public"."media_status" AS ENUM('active', 'replaced', 'deleted')`);
    await queryRunner.query(`CREATE TABLE "media_assets" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "module_id" uuid, "treatment_attempt_id" uuid, "child_id" uuid NOT NULL, "kind" "public"."media_kind" NOT NULL, "status" "public"."media_status" NOT NULL, "storage_key" character varying(255) NOT NULL, "mime_type" character varying(50) NOT NULL, "size_bytes" integer NOT NULL, "sha256" character(64) NOT NULL, "width" integer, "height" integer, "duration_ms" integer, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_media_assets_attempt" UNIQUE ("treatment_attempt_id"), CONSTRAINT "CHK_media_assets_owner" CHECK (("module_id" IS NULL) <> ("treatment_attempt_id" IS NULL)), CONSTRAINT "PK_ca47e9f67a5e5d8af1e75d66ee6" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_media_assets_child" ON "media_assets"  ("child_id", "kind") `);
    await queryRunner.query(`CREATE INDEX "IDX_media_assets_module" ON "media_assets"  ("module_id", "kind", "status") `);
    await queryRunner.query(`CREATE TABLE "questionnaire_answers" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "session_id" uuid NOT NULL, "item_no" smallint NOT NULL, "answer" boolean NOT NULL, "answered_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_questionnaire_answers_item" UNIQUE ("session_id", "item_no"), CONSTRAINT "PK_353fef8e031908634816fa91fd2" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "questionnaire_items" ("version" integer NOT NULL, "item_no" smallint NOT NULL, "module_type" "public"."module_type" NOT NULL, "text" text NOT NULL, "source_url" character varying(500), "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_c488b2206eebd484fdb55e10e2b" PRIMARY KEY ("version", "item_no"))`);
    await queryRunner.query(`CREATE TABLE "recommendations" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "module_type" "public"."module_type" NOT NULL, "risk_status" "public"."risk_status" NOT NULL, "text" text NOT NULL, CONSTRAINT "UQ_recommendations_pair" UNIQUE ("module_type", "risk_status"), CONSTRAINT "PK_23a8d2db26db8cabb6ae9d6cd87" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "dyscalculia_trials" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "module_id" uuid NOT NULL, "trial_no" integer NOT NULL, "item_type" character varying(10) NOT NULL, "dot_count" integer, "question_text" character varying(100), "correct_answer" integer NOT NULL, "options" jsonb NOT NULL, "answer" integer, "is_correct" boolean NOT NULL, "rt_ms" integer NOT NULL, "rt_limit_ms" integer, "timed_out" boolean NOT NULL, "is_problem" boolean NOT NULL, CONSTRAINT "UQ_dyscalculia_trials_no" UNIQUE ("module_id", "trial_no"), CONSTRAINT "CHK_dyscalculia_trials_rt" CHECK ("rt_ms" BETWEEN 0 AND 10000), CONSTRAINT "PK_734186cda19aeb27016ff7413c9" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "screening_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "module_type" "public"."module_type" NOT NULL, "level" integer, "item_no" integer NOT NULL, "item_type" character varying(10), "slot" smallint, "dot_count" integer, "text" text, "correct_answer" smallint, "options" jsonb, "version" integer NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_screening_items_no" UNIQUE ("version", "module_type", "item_no"), CONSTRAINT "CHK_screening_items_text" CHECK ("module_type" = 'dyscalculia' OR "text" IS NOT NULL), CONSTRAINT "CHK_screening_items_dyscalculia" CHECK ("module_type" <> 'dyscalculia' OR ("item_type" IS NOT NULL AND "item_type" IN ('hitung', 'operasi') AND "slot" IS NOT NULL AND "slot" BETWEEN 1 AND 10 AND "correct_answer" IS NOT NULL AND "options" IS NOT NULL AND ("item_type" <> 'hitung' OR "dot_count" IS NOT NULL) AND ("item_type" <> 'operasi' OR "text" IS NOT NULL))), CONSTRAINT "CHK_screening_items_level" CHECK (("module_type" = 'dysgraphia' AND "level" IS NULL) OR ("module_type" <> 'dysgraphia' AND "level" IS NOT NULL AND "level" BETWEEN 1 AND 3)), CONSTRAINT "PK_23064d5ea895b250992c850785b" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_screening_items_pick" ON "screening_items"  ("module_type", "level", "is_active") `);
    await queryRunner.query(`CREATE TABLE "treatment_programs" ("type" "public"."module_type" NOT NULL, "title" character varying(100) NOT NULL, "total_sessions" integer NOT NULL, CONSTRAINT "PK_ee2cfcc53a21ed013f8fb31f3a4" PRIMARY KEY ("type"))`);
    await queryRunner.query(`CREATE TYPE "public"."question_type" AS ENUM('LSM', 'MCQ', 'CNT', 'SYL', 'BLD', 'OPS', 'NUM', 'RDG', 'TRC', 'TYP')`);
    await queryRunner.query(`CREATE TABLE "treatment_questions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "treatment_session_id" uuid NOT NULL, "package" character varying(10) NOT NULL, "question_no" integer NOT NULL, "question_type" "public"."question_type" NOT NULL, "prompt_text" text NOT NULL, "prompt_audio" character varying(500), "prompt_image" character varying(500), "options" jsonb, "answer" jsonb, "time_limit_sec" integer, "hint" text, "config" jsonb NOT NULL, "version" integer NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_treatment_questions_no" UNIQUE ("version", "treatment_session_id", "package", "question_no"), CONSTRAINT "PK_9c6400069ad409d804088f5df30" PRIMARY KEY ("id"))`);
    await queryRunner.query(`ALTER TABLE "children" ADD "avatar_key" character varying(50)`);
    await queryRunner.query(`ALTER TABLE "children" ADD "parent_pin_hash" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "children" ADD "pin_failed_count" integer NOT NULL DEFAULT '0'`);
    await queryRunner.query(`ALTER TABLE "children" ADD "pin_locked_until" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "users" ADD "email_verified_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "users" ADD "active_child_id" uuid`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD "rotated_at" TIMESTAMP WITH TIME ZONE`);

    // Kolom waktu lama: nilai yang tersimpan dianggap UTC (zona waktu server Docker).
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "terms_accepted_at" TYPE TIMESTAMP WITH TIME ZONE USING "terms_accepted_at" AT TIME ZONE 'UTC', ALTER COLUMN "created_at" TYPE TIMESTAMP WITH TIME ZONE USING "created_at" AT TIME ZONE 'UTC', ALTER COLUMN "updated_at" TYPE TIMESTAMP WITH TIME ZONE USING "updated_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "children" ALTER COLUMN "created_at" TYPE TIMESTAMP WITH TIME ZONE USING "created_at" AT TIME ZONE 'UTC', ALTER COLUMN "updated_at" TYPE TIMESTAMP WITH TIME ZONE USING "updated_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "social_accounts" ALTER COLUMN "created_at" TYPE TIMESTAMP WITH TIME ZONE USING "created_at" AT TIME ZONE 'UTC', ALTER COLUMN "updated_at" TYPE TIMESTAMP WITH TIME ZONE USING "updated_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ALTER COLUMN "expires_at" TYPE TIMESTAMP WITH TIME ZONE USING "expires_at" AT TIME ZONE 'UTC', ALTER COLUMN "revoked_at" TYPE TIMESTAMP WITH TIME ZONE USING "revoked_at" AT TIME ZONE 'UTC', ALTER COLUMN "created_at" TYPE TIMESTAMP WITH TIME ZONE USING "created_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "password_reset_codes" ALTER COLUMN "expires_at" TYPE TIMESTAMP WITH TIME ZONE USING "expires_at" AT TIME ZONE 'UTC', ALTER COLUMN "used_at" TYPE TIMESTAMP WITH TIME ZONE USING "used_at" AT TIME ZONE 'UTC', ALTER COLUMN "created_at" TYPE TIMESTAMP WITH TIME ZONE USING "created_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`);
    await queryRunner.query(`ALTER TABLE "children" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`);
    await queryRunner.query(`ALTER TABLE "social_accounts" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`);
    await queryRunner.query(`ALTER TABLE "password_reset_codes" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`);
    await queryRunner.query(`ALTER TABLE "otp_codes" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()`);

    await queryRunner.query(`CREATE INDEX "IDX_children_user_created" ON "children"  ("user_id", "created_at") `);
    await queryRunner.query(`CREATE INDEX "IDX_refresh_tokens_user_active" ON "refresh_tokens"  ("user_id") WHERE "revoked_at" IS NULL`);
    await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "FK_3a7e494914c4d10ff01f9b9d730" FOREIGN KEY ("active_child_id") REFERENCES "children"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "screening_sessions" ADD CONSTRAINT "FK_1b1b1cb1872281f7d9a8e217320" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "screening_modules" ADD CONSTRAINT "FK_b7ade5ce26c6370d30c7181358b" FOREIGN KEY ("session_id") REFERENCES "screening_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "treatment_attempts" ADD CONSTRAINT "FK_612231bcdbe3d17b4c170741beb" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "treatment_attempts" ADD CONSTRAINT "FK_72e108135070261332f51eab14f" FOREIGN KEY ("treatment_session_id") REFERENCES "treatment_sessions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "media_assets" ADD CONSTRAINT "FK_db810170d039234dfefe0d071a2" FOREIGN KEY ("module_id") REFERENCES "screening_modules"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "media_assets" ADD CONSTRAINT "FK_05934307b2d70f6d95623ad4b03" FOREIGN KEY ("treatment_attempt_id") REFERENCES "treatment_attempts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "media_assets" ADD CONSTRAINT "FK_c826f63f38cee48d0380f44bc09" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "questionnaire_answers" ADD CONSTRAINT "FK_2fe6e24bc8ffcac642238ab02fb" FOREIGN KEY ("session_id") REFERENCES "screening_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "dyscalculia_trials" ADD CONSTRAINT "FK_830cd4d50ec6c07ff86eb17cf7a" FOREIGN KEY ("module_id") REFERENCES "screening_modules"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "treatment_questions" ADD CONSTRAINT "FK_3f02c217d5654bf01e683045cd8" FOREIGN KEY ("treatment_session_id") REFERENCES "treatment_sessions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    await queryRunner.query('CREATE INDEX "IDX_articles_title_trgm" ON "articles" USING gin ("title" gin_trgm_ops)');

    await this.moveData(queryRunner);
    await queryRunner.query('ALTER TABLE "children" DROP COLUMN "parent_pin"');
    await queryRunner.query('ALTER TABLE "children" DROP COLUMN "photo"');
  }

  private async moveData(queryRunner: QueryRunner): Promise<void> {
    const rows: { id: string; parent_pin: string }[] = await queryRunner.query(
      `SELECT "id", "parent_pin" FROM "children" WHERE "parent_pin" IS NOT NULL AND "parent_pin" <> ''`,
    );
    for (const row of rows) {
      await queryRunner.query('UPDATE "children" SET "parent_pin_hash" = $1 WHERE "id" = $2', [
        hashPassword(row.parent_pin),
        row.id,
      ]);
    }
    // Login mencari email huruf kecil. Baris yang akan bentrok dibiarkan.
    await queryRunner.query(
      `UPDATE "users" u SET "email" = lower(u."email") WHERE u."email" <> lower(u."email") AND NOT EXISTS (SELECT 1 FROM "users" o WHERE o."id" <> u."id" AND lower(o."email") = lower(u."email"))`,
    );
    await queryRunner.query('UPDATE "users" SET "email_verified_at" = "created_at"');
    await queryRunner.query(
      `UPDATE "users" u SET "active_child_id" = (SELECT c."id" FROM "children" c WHERE c."user_id" = u."id" ORDER BY c."created_at" DESC, c."id" LIMIT 1)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "treatment_questions" DROP CONSTRAINT "FK_3f02c217d5654bf01e683045cd8"`);
    await queryRunner.query(`ALTER TABLE "dyscalculia_trials" DROP CONSTRAINT "FK_830cd4d50ec6c07ff86eb17cf7a"`);
    await queryRunner.query(`ALTER TABLE "questionnaire_answers" DROP CONSTRAINT "FK_2fe6e24bc8ffcac642238ab02fb"`);
    await queryRunner.query(`ALTER TABLE "media_assets" DROP CONSTRAINT "FK_c826f63f38cee48d0380f44bc09"`);
    await queryRunner.query(`ALTER TABLE "media_assets" DROP CONSTRAINT "FK_05934307b2d70f6d95623ad4b03"`);
    await queryRunner.query(`ALTER TABLE "media_assets" DROP CONSTRAINT "FK_db810170d039234dfefe0d071a2"`);
    await queryRunner.query(`ALTER TABLE "treatment_attempts" DROP CONSTRAINT "FK_72e108135070261332f51eab14f"`);
    await queryRunner.query(`ALTER TABLE "treatment_attempts" DROP CONSTRAINT "FK_612231bcdbe3d17b4c170741beb"`);
    await queryRunner.query(`ALTER TABLE "screening_modules" DROP CONSTRAINT "FK_b7ade5ce26c6370d30c7181358b"`);
    await queryRunner.query(`ALTER TABLE "screening_sessions" DROP CONSTRAINT "FK_1b1b1cb1872281f7d9a8e217320"`);
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "FK_3a7e494914c4d10ff01f9b9d730"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_refresh_tokens_user_active"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_children_user_created"`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP COLUMN "rotated_at"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "active_child_id"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "email_verified_at"`);
    await queryRunner.query(`ALTER TABLE "children" DROP COLUMN "pin_locked_until"`);
    await queryRunner.query(`ALTER TABLE "children" DROP COLUMN "pin_failed_count"`);
    await queryRunner.query(`ALTER TABLE "children" DROP COLUMN "parent_pin_hash"`);
    await queryRunner.query(`ALTER TABLE "children" DROP COLUMN "avatar_key"`);
    await queryRunner.query(`ALTER TABLE "children" ADD "parent_pin" character varying(4)`);
    await queryRunner.query(`ALTER TABLE "children" ADD "photo" character varying(500)`);
    await queryRunner.query(`DROP TABLE "treatment_questions"`);
    await queryRunner.query(`DROP TYPE "public"."question_type"`);
    await queryRunner.query(`DROP TABLE "treatment_programs"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_screening_items_pick"`);
    await queryRunner.query(`DROP TABLE "screening_items"`);
    await queryRunner.query(`DROP TABLE "dyscalculia_trials"`);
    await queryRunner.query(`DROP TABLE "recommendations"`);
    await queryRunner.query(`DROP TABLE "questionnaire_items"`);
    await queryRunner.query(`DROP TABLE "questionnaire_answers"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_media_assets_module"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_media_assets_child"`);
    await queryRunner.query(`DROP TABLE "media_assets"`);
    await queryRunner.query(`DROP TYPE "public"."media_status"`);
    await queryRunner.query(`DROP TYPE "public"."media_kind"`);
    await queryRunner.query(`DROP TABLE "treatment_attempts"`);
    await queryRunner.query(`DROP TABLE "treatment_sessions"`);
    await queryRunner.query(`DROP TABLE "screening_modules"`);
    await queryRunner.query(`DROP TYPE "public"."risk_status"`);
    await queryRunner.query(`DROP TYPE "public"."module_status"`);
    await queryRunner.query(`DROP TYPE "public"."module_type"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_screening_sessions_running"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_screening_sessions_history"`);
    await queryRunner.query(`DROP TABLE "screening_sessions"`);
    await queryRunner.query(`DROP TYPE "public"."session_status"`);
    await queryRunner.query(`DROP TYPE "public"."session_kind"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_articles_category"`);
    await queryRunner.query(`DROP TABLE "articles"`);
    await queryRunner.query(`DROP TYPE "public"."article_category"`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "terms_accepted_at" TYPE TIMESTAMP USING "terms_accepted_at" AT TIME ZONE 'UTC', ALTER COLUMN "created_at" TYPE TIMESTAMP USING "created_at" AT TIME ZONE 'UTC', ALTER COLUMN "updated_at" TYPE TIMESTAMP USING "updated_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "children" ALTER COLUMN "created_at" TYPE TIMESTAMP USING "created_at" AT TIME ZONE 'UTC', ALTER COLUMN "updated_at" TYPE TIMESTAMP USING "updated_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "social_accounts" ALTER COLUMN "created_at" TYPE TIMESTAMP USING "created_at" AT TIME ZONE 'UTC', ALTER COLUMN "updated_at" TYPE TIMESTAMP USING "updated_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ALTER COLUMN "expires_at" TYPE TIMESTAMP USING "expires_at" AT TIME ZONE 'UTC', ALTER COLUMN "revoked_at" TYPE TIMESTAMP USING "revoked_at" AT TIME ZONE 'UTC', ALTER COLUMN "created_at" TYPE TIMESTAMP USING "created_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "password_reset_codes" ALTER COLUMN "expires_at" TYPE TIMESTAMP USING "expires_at" AT TIME ZONE 'UTC', ALTER COLUMN "used_at" TYPE TIMESTAMP USING "used_at" AT TIME ZONE 'UTC', ALTER COLUMN "created_at" TYPE TIMESTAMP USING "created_at" AT TIME ZONE 'UTC'`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`);
    await queryRunner.query(`ALTER TABLE "children" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`);
    await queryRunner.query(`ALTER TABLE "social_accounts" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`);
    await queryRunner.query(`ALTER TABLE "refresh_tokens" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`);
    await queryRunner.query(`ALTER TABLE "password_reset_codes" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`);
    await queryRunner.query(`ALTER TABLE "otp_codes" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`);
  }
}
