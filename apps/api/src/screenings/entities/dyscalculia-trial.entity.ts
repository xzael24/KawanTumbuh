import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ScreeningModule } from './screening-module.entity.js';

@Entity('dyscalculia_trials')
@Unique('UQ_dyscalculia_trials_no', ['moduleId', 'trialNo'])
@Check('CHK_dyscalculia_trials_rt', '"rt_ms" BETWEEN 0 AND 10000')
export class DyscalculiaTrial {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'module_id', type: 'uuid' })
  moduleId: string;

  @Column({ name: 'trial_no', type: 'int' })
  trialNo: number;

  @Column({ name: 'item_type', type: 'varchar', length: 10 })
  itemType: 'hitung' | 'operasi';

  @Column({ name: 'dot_count', type: 'int', nullable: true })
  dotCount: number | null;

  @Column({ name: 'question_text', type: 'varchar', length: 100, nullable: true })
  questionText: string | null;

  @Column({ name: 'correct_answer', type: 'int' })
  correctAnswer: number;

  @Column({ type: 'jsonb' })
  options: number[];

  @Column({ type: 'int', nullable: true })
  answer: number | null;

  @Column({ name: 'is_correct', type: 'boolean' })
  isCorrect: boolean;

  @Column({ name: 'rt_ms', type: 'int' })
  rtMs: number;

  @Column({ name: 'rt_limit_ms', type: 'int', nullable: true })
  rtLimitMs: number | null;

  @Column({ name: 'timed_out', type: 'boolean' })
  timedOut: boolean;

  @Column({ name: 'is_problem', type: 'boolean' })
  isProblem: boolean;

  @ManyToOne(() => ScreeningModule, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'module_id' })
  module: ScreeningModule | null;
}
