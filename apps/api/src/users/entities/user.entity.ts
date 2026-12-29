import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Child } from '../../children/entities/child.entity.js';
import { SocialAccount } from '../../auth/entities/social-account.entity.js';
import { RefreshToken } from '../../auth/entities/refresh-token.entity.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  username: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  // Menyimpan hash scrypt (bukan password asli), butuh panjang > 100 karakter.
  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ name: 'terms_accepted_at', type: 'timestamptz' })
  terms_accepted_at: Date;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({ name: 'active_child_id', type: 'uuid', nullable: true })
  activeChildId: string | null;

  @ManyToOne(() => Child, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'active_child_id' })
  activeChild: Child | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updated_at: Date;

  @OneToMany(() => Child, (child) => child.user)
  children: Child[];

  @OneToMany(() => SocialAccount, (s) => s.user)
  socialAccounts: SocialAccount[];

  @OneToMany(() => RefreshToken, (t) => t.user)
  refreshTokens: RefreshToken[];
}
