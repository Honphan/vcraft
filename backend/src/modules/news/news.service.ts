import { Injectable, NotFoundException } from '@nestjs/common';
import type { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { paginate } from '../../common/dto/paginated-response.js';
import { searchIds } from '../../common/utils/search.js';
import { uniqueSlug } from '../../common/utils/slugify.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateNewsDto, UpdateNewsDto } from './dto/news.dto.js';

const authorSelect = { select: { id: true, fullName: true } } as const;

@Injectable()
export class NewsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto, onlyPublished: boolean) {
    const where: Prisma.NewsPostWhereInput = {
      ...(onlyPublished && { isPublished: true }),
      id: await searchIds(this.prisma, query.q, Prisma.sql`news_posts t`, [
        Prisma.sql`t.title`,
      ]),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.newsPost.findMany({
        where,
        include: { author: authorSelect },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.newsPost.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findPublishedBySlug(slug: string) {
    const post = await this.prisma.newsPost.findFirst({
      where: { slug, isPublished: true },
      include: { author: authorSelect },
    });
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    return post;
  }

  create(authorId: string, dto: CreateNewsDto) {
    return this.prisma.newsPost.create({
      data: {
        ...dto,
        authorId,
        slug: uniqueSlug(dto.title),
        publishedAt: dto.isPublished ? new Date() : null,
      },
    });
  }

  async update(id: string, dto: UpdateNewsDto) {
    const current = await this.prisma.newsPost.findUniqueOrThrow({
      where: { id },
    });
    const publishingNow = dto.isPublished && !current.isPublished;
    return this.prisma.newsPost.update({
      where: { id },
      data: { ...dto, ...(publishingNow && { publishedAt: new Date() }) },
    });
  }

  async remove(id: string) {
    await this.prisma.newsPost.delete({ where: { id } });
  }
}
