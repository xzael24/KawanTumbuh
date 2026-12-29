import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export enum Gender {
  MALE = 'male',
  FEMALE = 'female',
}

@Entity('children')
@Index('IDX_children_user_created', ['userId', 'createdAt'])
export class Child {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'enum', enum: Gender })
  gender: Gender;

  @Column({ name: 'date_of_birth', type: 'date' })
  dateOfBirth: string;

  @Column({ name: 'avatar_key', type: 'varchar', length: 50, nullable: true })
  avatarKey: string | null;

  /** Hash scrypt. null hanya untuk anak lama yang belum punya PIN. */
  @Column({ name: 'parent_pin_hash', type: 'varchar', length: 255, nullable: true })
  parentPinHash: string | null;

  @Column({ name: 'pin_failed_count', type: 'int', default: 0 })
  pinFailedCount: number;

  @Column({ name: 'pin_locked_until', type: 'timestamptz', nullable: true })
  pinLockedUntil: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // Catatan: tipe union `User | null` disengaja. Emit `design:type` untuk union
  // adalah Object, bukan referensi kelas — mencegah TDZ crash karena siklus
  // import ESM antar entity (user.entity <-> child.entity).
  @ManyToOne(() => User, (user) => user.children, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User | null;
}
