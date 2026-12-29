import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';
import { TreatmentSession } from './treatment-session.entity.js';

export const QUESTION_TYPES = ['LSM', 'MCQ', 'CNT', 'SYL', 'BLD', 'OPS', 'NUM', 'RDG', 'TRC', 'TYP'];

@Entity('treatment_questions')
@Unique('UQ_treatment_questions_no', ['version', 'treatmentSessionId', 'package', 'questionNo'])
export class TreatmentQuestion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'treatment_session_id', type: 'uuid' })
  treatmentSessionId: string;

  @Column({ type: 'varchar', length: 10 })
  package: string;

  @Column({ name: 'question_no', type: 'int' })
  questionNo: number;

  @Column({ name: 'question_type', type: 'enum', enum: QUESTION_TYPES, enumName: 'question_type' })
  questionType: string;

  @Column({ name: 'prompt_text', type: 'text' })
  promptText: string;

  @Column({ name: 'prompt_audio', type: 'varchar', length: 500, nullable: true })
  promptAudio: string | null;

  @Column({ name: 'prompt_image', type: 'varchar', length: 500, nullable: true })
  promptImage: string | null;

  @Column({ type: 'jsonb', nullable: true })
  options: string[] | null;

  @Column({ type: 'jsonb', nullable: true })
  answer: unknown;

  @Column({ name: 'time_limit_sec', type: 'int', nullable: true })
  timeLimitSec: number | null;

  @Column({ type: 'text', nullable: true })
  hint: string | null;

  @Column({ type: 'jsonb' })
  config: Record<string, unknown>;

  @Column({ type: 'int' })
  version: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => TreatmentSession)
  @JoinColumn({ name: 'treatment_session_id' })
  session: TreatmentSession | null;
}
