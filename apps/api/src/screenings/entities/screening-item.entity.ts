import { Check, Column, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ModuleType } from '../../common/enums.js';

/** Bank soal skrining. Baris lama tidak diubah; isi baru masuk dengan version baru. */
@Entity('screening_items')
@Unique('UQ_screening_items_no', ['version', 'moduleType', 'itemNo'])
@Index('IDX_screening_items_pick', ['moduleType', 'level', 'isActive'])
@Check(
  'CHK_screening_items_level',
  `("module_type" = 'dysgraphia' AND "level" IS NULL) OR ("module_type" <> 'dysgraphia' AND "level" IS NOT NULL AND "level" BETWEEN 1 AND 3)`,
)
@Check(
  'CHK_screening_items_dyscalculia',
  `"module_type" <> 'dyscalculia' OR ("item_type" IS NOT NULL AND "item_type" IN ('hitung', 'operasi') AND "slot" IS NOT NULL AND "slot" BETWEEN 1 AND 10 AND "correct_answer" IS NOT NULL AND "options" IS NOT NULL AND ("item_type" <> 'hitung' OR "dot_count" IS NOT NULL) AND ("item_type" <> 'operasi' OR "text" IS NOT NULL))`,
)
@Check('CHK_screening_items_text', `"module_type" = 'dyscalculia' OR "text" IS NOT NULL`)
export class ScreeningItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'module_type', type: 'enum', enum: ModuleType, enumName: 'module_type' })
  moduleType: ModuleType;

  @Column({ type: 'int', nullable: true })
  level: number | null;

  @Column({ name: 'item_no', type: 'int' })
  itemNo: number;

  @Column({ name: 'item_type', type: 'varchar', length: 10, nullable: true })
  itemType: 'hitung' | 'operasi' | null;

  @Column({ type: 'smallint', nullable: true })
  slot: number | null;

  @Column({ name: 'dot_count', type: 'int', nullable: true })
  dotCount: number | null;

  @Column({ type: 'text', nullable: true })
  text: string | null;

  @Column({ name: 'correct_answer', type: 'smallint', nullable: true })
  correctAnswer: number | null;

  @Column({ type: 'jsonb', nullable: true })
  options: number[] | null;

  @Column({ type: 'int' })
  version: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
