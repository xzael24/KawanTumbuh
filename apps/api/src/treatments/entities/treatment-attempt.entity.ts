import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Child } from '../../children/entities/child.entity.js';
import { numeric } from '../../common/numeric.transformer.js';
import { TreatmentSession } from './treatment-session.entity.js';

@Entity('treatment_attempts')
@Unique('UQ_treatment_attempts_start', ['childId', 'treatmentSessionId', 'startedAt'])
@Check('CHK_treatment_attempts_stars', '"stars" BETWEEN 0 AND 3')
export class TreatmentAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'child_id', type: 'uuid' })
  childId: string;

  @Column({ name: 'treatment_session_id', type: 'uuid' })
  treatmentSessionId: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  package: string | null;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'completed_at', type: 'timestamptz' })
  completedAt: Date;

  @Column({ name: 'duration_sec', type: 'int' })
  durationSec: number;

  @Column({ type: 'int', nullable: true })
  correct: number | null;

  @Column({ type: 'int', nullable: true })
  total: number | null;

  @Column({ type: 'numeric', precision: 5, scale: 2, nullable: true, transformer: numeric })
  score: number | null;

  @Column({ type: 'smallint', nullable: true })
  stars: number | null;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'child_id' })
  child: Child | null;

  @ManyToOne(() => TreatmentSession)
  @JoinColumn({ name: 'treatment_session_id' })
  session: TreatmentSession | null;
}
