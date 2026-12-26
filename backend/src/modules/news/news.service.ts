import { Injectable, NotFoundException } from '@nestjs/common';
import type { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { paginate } from '../../common/dto/paginated-response.js';
import { searchIds } from '../../common/utils/search.js';
import { uniqueSlug } from '../../common/utils/slugify.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import type { CreateNewsDto, UpdateNewsDto } from './dto/news.dto.js';

const authorSelect = { select: { id: true, fullName: true } } as const;

@Injectable()
export class NewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImageProcessingService,
  ) {}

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

  async setCover(id: string, file: Express.Multer.File) {
    await this.prisma.newsPost.findUniqueOrThrow({
      where: { id },
      select: { id: true },
    });
    const stored = await this.images.storeGalleryImage(
      await this.images.validateImage(file),
      `news/${id}`,
    );
    return this.changeCover(id, stored).catch(async (error) => {
      await this.images.remove(stored.key);
      throw error;
    });
  }

  removeCover(id: string) {
    return this.changeCover(id, null);
  }

  async remove(id: string) {
    const { coverPublicId } = await this.prisma.newsPost.delete({
      where: { id },
      select: { coverPublicId: true },
    });
    if (coverPublicId) await this.images.remove(coverPublicId);
  }

  /** Khóa bài tin để hai lần đổi ảnh cùng lúc không bỏ sót ảnh cũ trong kho. */
  private async changeCover(
    id: string,
    cover: { key: string; url: string } | null,
  ) {
    const { post, oldKey } = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM news_posts WHERE id=${id}::uuid FOR UPDATE`;
      const old = await tx.newsPost.findUniqueOrThrow({
        where: { id },
        select: { coverPublicId: true },
      });
      const post = await tx.newsPost.update({
        where: { id },
        data: {
          coverUrl: cover?.url ?? null,
          coverPublicId: cover?.key ?? null,
        },
      });
      return { post, oldKey: old.coverPublicId };
    });
    if (oldKey) await this.images.remove(oldKey);
    return post;
  }
}
