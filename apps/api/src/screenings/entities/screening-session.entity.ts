import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Child } from '../../children/entities/child.entity.js';
import { SessionKind, SessionStatus } from '../../common/enums.js';

@Entity('screening_sessions')
@Check('CHK_screening_sessions_level', '"level" BETWEEN 1 AND 3')
@Unique('UQ_screening_sessions_request', ['userId', 'clientRequestId'])
@Index('UQ_screening_sessions_running', ['childId'], { unique: true, where: `"status" = 'in_progress'` })
@Index('IDX_screening_sessions_history', ['childId', 'completedAt'])
export class ScreeningSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'child_id', type: 'uuid' })
  childId: string;

  @Column({ type: 'enum', enum: SessionKind, enumName: 'session_kind' })
  kind: SessionKind;

  @Column({ type: 'enum', enum: SessionStatus, enumName: 'session_status' })
  status: SessionStatus;

  @Column({ name: 'consent_at', type: 'timestamptz' })
  consentAt: Date;

  @Column({ name: 'child_age_months', type: 'int' })
  childAgeMonths: number;

  @Column({ type: 'int' })
  level: number;

  @Column({ name: 'questionnaire_version', type: 'int' })
  questionnaireVersion: number;

  @Column({ name: 'client_request_id', type: 'uuid' })
  clientRequestId: string;

  /** Soal terpilih beserta jawaban benar; jawaban benar tidak pernah dikirim ke client. */
  @Column({ type: 'jsonb' })
  stimulus: Record<string, any>;

  @Column({ type: 'jsonb', nullable: true })
  report: Record<string, any> | null;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'child_id' })
  child: Child | null;
}
