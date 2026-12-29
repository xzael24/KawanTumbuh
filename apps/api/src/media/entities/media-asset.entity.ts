import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Child } from '../../children/entities/child.entity.js';
import { MediaKind, MediaStatus } from '../../common/enums.js';
import { ScreeningModule } from '../../screenings/entities/screening-module.entity.js';
import { TreatmentAttempt } from '../../treatments/entities/treatment-attempt.entity.js';

@Entity('media_assets')
@Check('CHK_media_assets_owner', '("module_id" IS NULL) <> ("treatment_attempt_id" IS NULL)')
@Unique('UQ_media_assets_attempt', ['treatmentAttemptId'])
@Index('IDX_media_assets_module', ['moduleId', 'kind', 'status'])
@Index('IDX_media_assets_child', ['childId', 'kind'])
export class MediaAsset {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'module_id', type: 'uuid', nullable: true })
  moduleId: string | null;

  @Column({ name: 'treatment_attempt_id', type: 'uuid', nullable: true })
  treatmentAttemptId: string | null;

  @Column({ name: 'child_id', type: 'uuid' })
  childId: string;

  @Column({ type: 'enum', enum: MediaKind, enumName: 'media_kind' })
  kind: MediaKind;

  @Column({ type: 'enum', enum: MediaStatus, enumName: 'media_status' })
  status: MediaStatus;

  @Column({ name: 'storage_key', type: 'varchar', length: 255 })
  storageKey: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 50 })
  mimeType: string;

  @Column({ name: 'size_bytes', type: 'int' })
  sizeBytes: number;

  @Column({ type: 'char', length: 64 })
  sha256: string;

  @Column({ type: 'int', nullable: true })
  width: number | null;

  @Column({ type: 'int', nullable: true })
  height: number | null;

  @Column({ name: 'duration_ms', type: 'int', nullable: true })
  durationMs: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => ScreeningModule, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'module_id' })
  module: ScreeningModule | null;

  @ManyToOne(() => TreatmentAttempt, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'treatment_attempt_id' })
  treatmentAttempt: TreatmentAttempt | null;

  @ManyToOne(() => Child, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'child_id' })
  child: Child | null;
}
