import { Column, Entity, PrimaryColumn } from 'typeorm';
import { ModuleType } from '../../common/enums.js';

@Entity('questionnaire_items')
export class QuestionnaireItem {
  @PrimaryColumn({ type: 'int' })
  version: number;

  @PrimaryColumn({ name: 'item_no', type: 'smallint' })
  itemNo: number;

  @Column({ name: 'module_type', type: 'enum', enum: ModuleType, enumName: 'module_type' })
  moduleType: ModuleType;

  @Column({ type: 'text' })
  text: string;

  @Column({ name: 'source_url', type: 'varchar', length: 500, nullable: true })
  sourceUrl: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
