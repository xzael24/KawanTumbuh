import { Controller, Get, Injectable, Module, Param, Query, UseGuards } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ILike, Repository } from 'typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { TokenModule } from '../auth/token.module.js';
import { AppError } from '../common/app-error.js';
import { ArticleCategory } from '../common/enums.js';
import { PaginationDto } from '../common/pagination.dto.js';
import { Article } from './entities/article.entity.js';

export class ArticleQueryDto extends PaginationDto {
  @IsOptional()
  @IsIn(['semua', ...Object.values(ArticleCategory)], { message: 'category tidak dikenal' })
  category?: ArticleCategory | 'semua';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

const summary = (a: Article) => ({
  id: a.id,
  slug: a.slug,
  title: a.title,
  category: a.category,
  publishedAt: a.publishedAt,
  imageUrl: a.imageUrl,
  summary: a.summary,
  wikipediaTitle: a.wikipediaTitle,
});

@Injectable()
export class ArticlesService {
  constructor(@InjectRepository(Article) private readonly articles: Repository<Article>) {}

  async list(query: ArticleQueryDto) {
    // % dan _ dari pengguna dicari apa adanya, bukan sebagai wildcard.
    const q = query.q?.trim().replace(/[\\%_]/g, '\\$&');
    const where = {
      isPublished: true,
      ...(query.category && query.category !== 'semua' ? { category: query.category } : {}),
      ...(q ? { title: ILike(`%${q}%`) } : {}),
    };
    const total = await this.articles.count({ where });
    const rows = await this.articles.find({
      where,
      order: { publishedAt: 'DESC', title: 'ASC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return { items: rows.map(summary), total };
  }

  async detail(slug: string) {
    const article = await this.articles.findOne({ where: { slug, isPublished: true } });
    if (!article) throw new AppError(404, 'ARTICLE_NOT_FOUND', 'Artikel tidak ditemukan');
    return {
      ...summary(article),
      intro: article.intro,
      tips: article.tips,
      body: article.body,
      references: article.references,
    };
  }
}

@Controller('articles')
@UseGuards(JwtAuthGuard)
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Get()
  list(@Query() query: ArticleQueryDto) {
    return this.articles.list(query);
  }

  @Get(':slug')
  detail(@Param('slug') slug: string) {
    return this.articles.detail(slug);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Article]), TokenModule],
  controllers: [ArticlesController],
  providers: [ArticlesService],
})
export class ArticlesModule {}
