import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { ArticleCategory } from '../../common/enums.js';

@Entity('articles')
@Index('IDX_articles_category', ['category', 'publishedAt'])
export class Article {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  slug: string;

  // Index trigram (pg_trgm) dibuat lewat SQL di migrasi; didaftarkan supaya tidak dihapus migration:check.
  @Index('IDX_articles_title_trgm', { synchronize: false })
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'enum', enum: ArticleCategory, enumName: 'article_category' })
  category: ArticleCategory;

  @Column({ name: 'published_at', type: 'timestamptz' })
  publishedAt: Date;

  @Column({ name: 'image_url', type: 'varchar', length: 500, nullable: true })
  imageUrl: string | null;

  @Column({ type: 'text' })
  summary: string;

  @Column({ name: 'wikipedia_title', type: 'varchar', length: 255, nullable: true })
  wikipediaTitle: string | null;

  @Column({ type: 'text', nullable: true })
  intro: string | null;

  @Column({ type: 'jsonb', default: () => `'[]'` })
  tips: string[];

  @Column({ type: 'text', nullable: true })
  body: string | null;

  @Column({ type: 'jsonb', default: () => `'[]'` })
  references: string[];

  @Column({ name: 'is_published', type: 'boolean', default: true })
  isPublished: boolean;
}
