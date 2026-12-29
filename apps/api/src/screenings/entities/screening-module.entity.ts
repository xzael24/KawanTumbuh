import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ModuleStatus, ModuleType, RiskStatus } from '../../common/enums.js';
import { numeric } from '../../common/numeric.transformer.js';
import { ScreeningSession } from './screening-session.entity.js';

@Entity('screening_modules')
@Unique('UQ_screening_modules_type', ['sessionId', 'type'])
@Check('CHK_screening_modules_test_score', '"test_score" BETWEEN 0 AND 100')
@Check('CHK_screening_modules_questionnaire_score', '"questionnaire_score" BETWEEN 0 AND 100')
@Check('CHK_screening_modules_final_score', '"final_score" BETWEEN 0 AND 100')
@Check('CHK_screening_modules_final_pair', '("final_score" IS NULL) = ("risk_status" IS NULL)')
export class ScreeningModule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId: string;

  @Column({ type: 'enum', enum: ModuleType, enumName: 'module_type' })
  type: ModuleType;

  @Column({ name: 'sort_order', type: 'int' })
  sortOrder: number;

  @Column({ type: 'enum', enum: ModuleStatus, enumName: 'module_status' })
  status: ModuleStatus;

  /** Naik setiap kali modul diklaim untuk diproses. */
  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ name: 'test_score', type: 'numeric', precision: 5, scale: 2, nullable: true, transformer: numeric })
  testScore: number | null;

  @Column({ name: 'questionnaire_score', type: 'numeric', precision: 5, scale: 2, nullable: true, transformer: numeric })
  questionnaireScore: number | null;

  @Column({ name: 'final_score', type: 'smallint', nullable: true })
  finalScore: number | null;

  @Column({ name: 'risk_status', type: 'enum', enum: RiskStatus, enumName: 'risk_status', nullable: true })
  riskStatus: RiskStatus | null;

  @Column({ name: 'rule_version', type: 'varchar', length: 50, nullable: true })
  ruleVersion: string | null;

  @Column({ name: 'triggered_count', type: 'int', nullable: true })
  triggeredCount: number | null;

  @Column({ name: 'indicator_total', type: 'int', nullable: true })
  indicatorTotal: number | null;

  @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true, transformer: numeric })
  confidence: number | null;

  @Column({ type: 'jsonb', nullable: true })
  metrics: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  indications: string[] | null;

  @Column({ type: 'jsonb', nullable: true })
  notes: string[] | null;

  @Column({ name: 'engine_version', type: 'varchar', length: 50, nullable: true })
  engineVersion: string | null;

  @Column({ name: 'ai_raw', type: 'jsonb', nullable: true })
  aiRaw: Record<string, any> | null;

  @Column({ name: 'ai_latency_ms', type: 'int', nullable: true })
  aiLatencyMs: number | null;

  @Column({ name: 'error_code', type: 'varchar', length: 50, nullable: true })
  errorCode: string | null;

  /** Waktu klaim terakhir; status processing yang terlalu lama dianggap gagal. */
  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'scored_at', type: 'timestamptz', nullable: true })
  scoredAt: Date | null;

  @ManyToOne(() => ScreeningSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session: ScreeningSession | null;
}
