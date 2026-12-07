import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import { uniqueSlug } from '../../common/utils/slugify.js';
import { Prisma } from '../../generated/prisma/client.js';
import {
  ArtworkStatus,
  WorkshopApproval,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import { WorkshopsService } from '../workshops/workshops.service.js';
import type {
  CreateArtworkDto,
  ListArtworksQueryDto,
  UpdateArtworkDto,
} from './dto/artworks.dto.js';

@Injectable()
export class ArtworksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly images: ImageProcessingService,
  ) {}

  async listPublic(query: ListArtworksQueryDto) {
    const trimmedQ = query.q?.trim();
    const where: Prisma.ArtworkWhereInput = {
      status: ArtworkStatus.PUBLISHED,
      workshop: { approvalStatus: WorkshopApproval.APPROVED },
      workshopId: query.workshopId,
      theme: query.theme,
      ...(query.ids?.length && { id: { in: query.ids } }),
      ...(trimmedQ && {
        OR: [
          { title: { contains: trimmedQ, mode: 'insensitive' } },
          { theme: { contains: trimmedQ, mode: 'insensitive' } },
          { workshop: { name: { contains: trimmedQ, mode: 'insensitive' } } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.artwork.findMany({
        where,
        include: { workshop: { select: { id: true, slug: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findBySlug(slug: string) {
    const artwork = await this.prisma.artwork.findFirst({
      where: { slug, status: ArtworkStatus.PUBLISHED },
      include: {
        workshop: {
          select: { id: true, slug: true, name: true, address: true },
        },
        images: { orderBy: { sortOrder: 'asc' } },
        batches: {
          where: { publicVisible: true },
          select: { batchCode: true, status: true, completedAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!artwork) throw new NotFoundException('Không tìm thấy tác phẩm');
    return artwork;
  }

  async listMine(ownerId: string) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    return this.prisma.artwork.findMany({
      where: { workshopId: workshop.id },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async create(ownerId: string, dto: CreateArtworkDto) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    return this.prisma.artwork.create({
      data: { ...dto, workshopId: workshop.id, slug: uniqueSlug(dto.title) },
    });
  }

  async update(ownerId: string, id: string, dto: UpdateArtworkDto) {
    await this.requireOwnArtwork(ownerId, id);
    return this.prisma.artwork.update({ where: { id }, data: dto });
  }

  async remove(ownerId: string, id: string) {
    await this.requireOwnArtwork(ownerId, id);
    const images = await this.prisma.artworkImage.findMany({
      where: { artworkId: id },
      select: { cloudinaryPublicId: true },
    });
    try {
      await this.prisma.artwork.delete({ where: { id } });
    } catch (error) {
      // Giữ FK làm chốt kiểm tra cả khi đơn hàng được tạo đồng thời với thao tác xóa.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'Tác phẩm đã có trong đơn hàng nên không thể xóa. Hãy chuyển sang trạng thái lưu trữ để ngừng trưng bày.',
        );
      }
      throw error;
    }
    await Promise.all(
      images.map((img) => this.images.remove(img.cloudinaryPublicId)),
    );
  }

  async addImages(ownerId: string, id: string, files: Express.Multer.File[]) {
    const artwork = await this.requireOwnArtwork(ownerId, id);
    const start = await this.prisma.artworkImage.count({
      where: { artworkId: id },
    });
    const processed = await Promise.all(
      files.map((f) => this.images.processAndStore(f, `artworks/${id}`)),
    );
    await this.prisma.artworkImage.createMany({
      data: processed.map((img, i) => ({
        artworkId: id,
        cloudinaryPublicId: img.key,
        url: img.url,
        sortOrder: start + i,
      })),
    });
    // Ảnh đầu tiên làm ảnh bìa nếu chưa có
    if (!artwork.coverUrl && processed[0]) {
      await this.prisma.artwork.update({
        where: { id },
        data: { coverUrl: processed[0].url },
      });
    }
    return this.prisma.artworkImage.findMany({
      where: { artworkId: id },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async removeImage(ownerId: string, id: string, imageId: string) {
    await this.requireOwnArtwork(ownerId, id);
    const image = await this.prisma.artworkImage.findFirst({
      where: { id: imageId, artworkId: id },
    });
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');
    await this.prisma.artworkImage.delete({ where: { id: imageId } });
    await this.images.remove(image.cloudinaryPublicId);
  }

  /** Dùng lại ở production-batches. */
  async requireOwnArtwork(ownerId: string, artworkId: string) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    const artwork = await this.prisma.artwork.findFirst({
      where: { id: artworkId, workshopId: workshop.id },
    });
    if (!artwork)
      throw new NotFoundException('Không tìm thấy tác phẩm của bạn');
    return artwork;
  }
}
