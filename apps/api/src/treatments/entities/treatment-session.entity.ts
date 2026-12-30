import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ModuleType } from '../../common/enums.js';

@Entity('treatment_sessions')
@Unique('UQ_treatment_sessions_order', ['programType', 'level', 'sortOrder'])
@Check('CHK_treatment_sessions_level', '"level" BETWEEN 1 AND 3')
@Check('CHK_treatment_sessions_order', '"sort_order" BETWEEN 1 AND 7')
export class TreatmentSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'program_type', type: 'enum', enum: ModuleType, enumName: 'module_type' })
  programType: ModuleType;

  @Column({ type: 'int' })
  level: number;

  @Column({ name: 'sort_order', type: 'int' })
  sortOrder: number;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'text', nullable: true })
  goal: string | null;

  @Column({ name: 'question_types', type: 'jsonb' })
  questionTypes: string[];

  @Column({ name: 'question_count', type: 'int' })
  questionCount: number;
}
