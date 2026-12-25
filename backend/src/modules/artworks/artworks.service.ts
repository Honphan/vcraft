import type { AuthUser } from '../../common/types/auth-user.js';
import { uploadGallery, workshopAccess } from '../../storage/gallery-upload.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { paginate } from '../../common/dto/paginated-response.js';
import { openWorkshop } from '../../common/utils/open-workshop.js';
import { searchIds } from '../../common/utils/search.js';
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
  AdjustArtworkInventoryDto,
  CreateArtworkDto,
  ListArtworksQueryDto,
  ListMyArtworksQueryDto,
  UpdateArtworkDto,
} from './dto/artworks.dto.js';

const publicBatches = {
  where: { publicVisible: true },
  select: { batchCode: true, status: true, completedAt: true },
  orderBy: { createdAt: 'desc' },
} satisfies Prisma.Artwork$batchesArgs;

@Injectable()
export class ArtworksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly images: ImageProcessingService,
  ) {}

  async listPublic(query: ListArtworksQueryDto) {
    const matched = await searchIds(
      this.prisma,
      query.q,
      Prisma.sql`artworks t JOIN workshops w ON w.id = t.workshop_id`,
      [Prisma.sql`t.title`, Prisma.sql`t.theme`, Prisma.sql`w.name`],
    );
    const where: Prisma.ArtworkWhereInput = {
      status: ArtworkStatus.PUBLISHED,
      workshop: openWorkshop,
      workshopId: query.workshopId,
      theme: query.theme,
      ...(query.ids?.length && { id: { in: query.ids } }),
      ...(matched && { AND: { id: matched } }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.artwork.findMany({
        where,
        include: {
          workshop: {
            select: { id: true, slug: true, name: true, approvalStatus: true },
          },
          batches: publicBatches,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  async findPublic(idOrSlug: string) {
    const artwork = await this.prisma.artwork.findFirst({
      where: {
        ...(isUUID(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug }),
        status: ArtworkStatus.PUBLISHED,
        workshop: openWorkshop,
      },
      include: {
        workshop: {
          select: {
            id: true,
            slug: true,
            name: true,
            address: true,
            approvalStatus: true,
          },
        },
        images: { orderBy: { sortOrder: 'asc' } },
        batches: publicBatches,
      },
    });
    if (!artwork) throw new NotFoundException('Không tìm thấy tác phẩm');
    return artwork;
  }

  async listMine(ownerId: string, query: ListMyArtworksQueryDto) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    const where: Prisma.ArtworkWhereInput = {
      workshopId: workshop.id,
      status: query.status,
      id: await searchIds(this.prisma, query.q, Prisma.sql`artworks t`, [
        Prisma.sql`t.title`,
      ]),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.artwork.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  /** Chi tiết để chủ xưởng sửa, gồm cả bản nháp và bản lưu trữ. */
  async findMine(ownerId: string, id: string) {
    await this.requireOwnArtwork(ownerId, id);
    return this.prisma.artwork.findUniqueOrThrow({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { batches: true, orderItems: true } },
      },
    });
  }

  async create(ownerId: string, dto: CreateArtworkDto) {
    return this.prisma.$transaction(async (tx) => {
      const workshop = await this.lockOwnWorkshop(tx, ownerId);
      this.assertApproved(workshop.approvalStatus, dto.saleEnabled);
      this.assertSalePrice(dto.saleEnabled ?? false, dto.displayPrice);
      const firstPublishedAt =
        dto.status === ArtworkStatus.PUBLISHED ? new Date() : undefined;
      return tx.artwork.create({
        data: {
          ...dto,
          firstPublishedAt,
          workshopId: workshop.id,
          slug: uniqueSlug(dto.title),
        },
      });
    }, this.writeTransactionOptions);
  }

  async update(ownerId: string, id: string, dto: UpdateArtworkDto) {
    return this.prisma.$transaction(async (tx) => {
      const artwork = await this.lockOwnArtwork(tx, ownerId, id);
      const saleEnabled = dto.saleEnabled ?? artwork.saleEnabled;
      const price =
        dto.displayPrice !== undefined
          ? dto.displayPrice
          : artwork.displayPrice;
      this.assertApproved(artwork.workshop.approvalStatus, saleEnabled);
      this.assertSalePrice(saleEnabled, price);
      return tx.artwork.update({
        where: { id },
        data: {
          ...dto,
          ...(dto.status === ArtworkStatus.PUBLISHED &&
            !artwork.firstPublishedAt && { firstPublishedAt: new Date() }),
        },
      });
    }, this.writeTransactionOptions);
  }

  async adjustInventory(
    user: AuthUser,
    id: string,
    { delta }: AdjustArtworkInventoryDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (user.role !== 'ADMIN' && user.role !== 'ARTISAN')
        throw new ForbiddenException();
      const artwork =
        user.role === 'ARTISAN'
          ? await this.lockOwnArtwork(tx, user.id, id)
          : (
              await tx.$queryRaw<
                { workshopId: string }[]
              >`SELECT workshop_id AS "workshopId" FROM artworks WHERE id=${id}::uuid FOR UPDATE`
            )[0];
      if (!artwork) throw new NotFoundException('Không tìm thấy tác phẩm');
      // Cộng/trừ ngay trong SQL, không ghi đè số tồn lấy từ frontend.
      // Điều kiện cũng bảo vệ khi checkout đang thay đổi cùng một hàng.
      const { count } = await tx.artwork.updateMany({
        where: {
          id,
          workshopId: artwork.workshopId,
          stockQuantity:
            delta < 0 ? { gte: -delta } : { lte: 2147483647 - delta },
        },
        data: { stockQuantity: { increment: delta } },
      });
      if (count !== 1) {
        throw new ConflictException(
          delta < 0
            ? 'Không đủ tồn kho để giảm số lượng này'
            : 'Tồn kho sau điều chỉnh vượt giới hạn cho phép',
        );
      }
      return tx.artwork.findUniqueOrThrow({ where: { id } });
    }, this.writeTransactionOptions);
  }

  private readonly writeTransactionOptions = {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 5000,
    timeout: 10000,
  };

  private assertSalePrice(
    saleEnabled: boolean,
    price: Prisma.Decimal | number | null | undefined,
  ) {
    if (
      saleEnabled &&
      (price == null ||
        !new Prisma.Decimal(price).isFinite() ||
        !new Prisma.Decimal(price).greaterThan(0))
    ) {
      throw new BadRequestException(
        'Sản phẩm bán trực tiếp phải có giá hợp lệ',
      );
    }
  }

  private assertApproved(status: WorkshopApproval, selling?: boolean) {
    if (selling && status !== WorkshopApproval.APPROVED)
      throw new ForbiddenException('Xưởng chưa được duyệt để bán trực tiếp');
  }

  private async lockOwnWorkshop(tx: Prisma.TransactionClient, ownerId: string) {
    const [workshop] = await tx.$queryRaw<
      { id: string; approvalStatus: WorkshopApproval }[]
    >`
      SELECT "id", approval_status AS "approvalStatus" FROM "workshops"
      WHERE "owner_id" = ${ownerId}::uuid
      FOR UPDATE
    `;
    if (!workshop) throw new NotFoundException('Bạn chưa tạo hồ sơ xưởng');
    return workshop;
  }

  private async lockOwnArtwork(
    tx: Prisma.TransactionClient,
    ownerId: string,
    id: string,
  ) {
    // Giữ cùng thứ tự Workshop → Artwork với thiết kế checkout.
    const workshop = await this.lockOwnWorkshop(tx, ownerId);
    const [artwork] = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "artworks"
      WHERE "id" = ${id}::uuid AND "workshop_id" = ${workshop.id}::uuid
      FOR UPDATE
    `;
    if (!artwork)
      throw new NotFoundException('Không tìm thấy tác phẩm của bạn');
    return tx.artwork.findUniqueOrThrow({
      where: { id },
      include: { workshop: { select: { approvalStatus: true } } },
    });
  }

  async remove(ownerId: string, id: string) {
    await this.requireOwnArtwork(ownerId, id);
    try {
      const images = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM artworks WHERE id=${id}::uuid FOR UPDATE`;
        const images = await tx.artworkImage.findMany({
          where: { artworkId: id },
          select: { cloudinaryPublicId: true },
        });
        await tx.artwork.delete({ where: { id } });
        return images;
      });
      await Promise.allSettled(
        images.map((img) => this.images.remove(img.cloudinaryPublicId)),
      );
    } catch (error) {
      // Khóa ngoại là chốt cuối, đúng cả khi đơn hàng hoặc lô được tạo đồng thời.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'Tác phẩm đã có đơn hàng hoặc lô sản xuất nên không thể xóa. Hãy chuyển sang trạng thái lưu trữ để ngừng trưng bày.',
        );
      }
      throw error;
    }
  }

  async addImages(user: AuthUser, id: string, files: Express.Multer.File[]) {
    const where = { artworkId: id };
    return uploadGallery(this.prisma, this.images, files, {
      parent: Prisma.sql`SELECT w.id FROM artworks a JOIN workshops w ON w.id=a.workshop_id WHERE a.id=${id}::uuid AND ${workshopAccess(user)}`,
      folder: `artworks/${id}`,
      limit: 10,
      orders: (db) =>
        db.artworkImage.findMany({ where, select: { sortOrder: true } }),
      save: async (tx, rows) => {
        await tx.artworkImage.createMany({
          data: rows.map((row) => ({ ...row, ...where })),
        });
        await tx.artwork.updateMany({
          where: { id, coverUrl: null },
          data: { coverUrl: rows[0].url },
        });
        return tx.artworkImage.findMany({
          where,
          orderBy: { sortOrder: 'asc' },
        });
      },
    });
  }

  async removeImage(ownerId: string, id: string, imageId: string) {
    await this.requireOwnArtwork(ownerId, id);
    const image = await this.prisma.artworkImage.findFirst({
      select: { id: true, cloudinaryPublicId: true, url: true },
      where: { id: imageId, artworkId: id },
    });
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM artworks WHERE id=${id}::uuid FOR UPDATE`;
      await tx.artworkImage.delete({ where: { id: imageId } });
      // Ảnh bìa bị xóa thì lấy ảnh kế tiếp, tránh coverUrl trỏ tới ảnh không còn.
      const next = await tx.artworkImage.findFirst({
        where: { artworkId: id },
        orderBy: { sortOrder: 'asc' },
        select: { url: true },
      });
      await tx.artwork.updateMany({
        where: { id, coverUrl: image.url },
        data: { coverUrl: next?.url ?? null },
      });
    });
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
