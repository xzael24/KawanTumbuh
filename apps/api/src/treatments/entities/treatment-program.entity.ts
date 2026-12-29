import { Column, Entity, PrimaryColumn } from 'typeorm';
import { ModuleType } from '../../common/enums.js';

@Entity('treatment_programs')
export class TreatmentProgram {
  @PrimaryColumn({ type: 'enum', enum: ModuleType, enumName: 'module_type' })
  type: ModuleType;

  @Column({ type: 'varchar', length: 100 })
  title: string;

  @Column({ name: 'total_sessions', type: 'int' })
  totalSessions: number;
}
