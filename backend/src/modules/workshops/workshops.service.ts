import type { AuthUser } from '../../common/types/auth-user.js';
import { uploadGallery, workshopAccess } from '../../storage/gallery-upload.js';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import { uniqueSlug } from '../../common/utils/slugify.js';
import { Prisma } from '../../generated/prisma/client.js';
import { UserStatus, WorkshopApproval } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import type {
  AdminListWorkshopsQueryDto,
  CreateWorkshopDto,
  ListWorkshopsQueryDto,
  ReviewWorkshopDto,
  UpdateWorkshopDto,
} from './dto/workshops.dto.js';

@Injectable()
export class WorkshopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImageProcessingService,
  ) {}

  // ───────────── Public ─────────────

  async listPublic(query: ListWorkshopsQueryDto) {
    const where: Prisma.WorkshopWhereInput = {
      approvalStatus: WorkshopApproval.APPROVED,
      ...(query.visiting && { visitingEnabled: query.visiting === 'true' }),
      ...(query.q && { name: { contains: query.q, mode: 'insensitive' } }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.workshop.findMany({
        where,
        include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
        orderBy: { name: 'asc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.workshop.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  /** Dữ liệu ghim cho bản đồ làng nghề (chỉ xưởng đã duyệt và có tọa độ). */
  mapPins() {
    return this.prisma.workshop.findMany({
      where: {
        approvalStatus: WorkshopApproval.APPROVED,
        latitude: { not: null },
        longitude: { not: null },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
        visitingEnabled: true,
        visitingHours: true,
        images: {
          select: { url: true, alt: true },
          orderBy: { sortOrder: 'asc' },
          take: 1,
        },
      },
    });
  }

  async findBySlug(slug: string) {
    const workshop = await this.prisma.workshop.findFirst({
      where: { slug, approvalStatus: WorkshopApproval.APPROVED },
      include: {
        owner: { select: { fullName: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        artworks: {
          where: { status: 'PUBLISHED' },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!workshop) throw new NotFoundException('Không tìm thấy xưởng');
    return workshop;
  }

  // ───────────── Artisan (xưởng của tôi) ─────────────

  /** Dùng lại ở artworks / batches / bids để kiểm tra quyền sở hữu. */
  async requireOwnWorkshop(ownerId: string) {
    const workshop = await this.prisma.workshop.findUnique({
      where: { ownerId },
    });
    if (!workshop) {
      throw new NotFoundException('Bạn chưa tạo hồ sơ xưởng');
    }
    return workshop;
  }

  findMine(ownerId: string) {
    return this.prisma.workshop.findUnique({
      where: { ownerId },
      include: { images: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async createMine(ownerId: string, dto: CreateWorkshopDto) {
    if (await this.prisma.workshop.findUnique({ where: { ownerId } })) {
      throw new ConflictException('Mỗi tài khoản chỉ có một hồ sơ xưởng');
    }
    return this.prisma.workshop.create({
      data: { ...dto, ownerId, slug: uniqueSlug(dto.name) },
    });
  }

  async updateMine(ownerId: string, dto: UpdateWorkshopDto) {
    const workshop = await this.requireOwnWorkshop(ownerId);
    return this.prisma.workshop.update({
      where: { id: workshop.id },
      data: dto,
    });
  }

  async addImages(
    user: AuthUser,
    files: Express.Multer.File[],
    workshopId?: string,
  ) {
    const id = workshopId ?? (await this.requireOwnWorkshop(user.id)).id;
    const where = { workshopId: id };
    return uploadGallery(this.prisma, this.images, files, {
      parent: Prisma.sql`SELECT w.id FROM workshops w WHERE w.id=${id}::uuid AND ${workshopAccess(user)}`,
      folder: `workshops/${id}`,
      limit: 10,
      orders: (db) =>
        db.workshopImage.findMany({ where, select: { sortOrder: true } }),
      save: async (tx, rows) => {
        await tx.workshopImage.createMany({
          data: rows.map((row) => ({ ...row, ...where })),
        });

        return tx.workshop.findUniqueOrThrow({
          where: { id },
          include: { images: { orderBy: { sortOrder: 'asc' } } },
        });
      },
    });
  }

  async removeImage(ownerId: string, imageId: string) {
    const workshop = await this.requireOwnWorkshop(ownerId);
    const image = await this.prisma.workshopImage.findFirst({
      select: { id: true, cloudinaryPublicId: true },
      where: { id: imageId, workshopId: workshop.id },
    });
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');
    await this.prisma.workshopImage.delete({ where: { id: image.id } });
    await this.images.remove(image.cloudinaryPublicId);
  }

  // ───────────── Admin (BQL làng nghề) ─────────────

  async listForAdmin(query: AdminListWorkshopsQueryDto) {
    const where: Prisma.WorkshopWhereInput = {
      approvalStatus: query.approvalStatus,
      ...(query.q && { name: { contains: query.q, mode: 'insensitive' } }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.workshop.findMany({
        where,
        include: {
          owner: {
            select: { id: true, email: true, fullName: true, status: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.workshop.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  /** Chỉ kích hoạt chủ xưởng đang chờ duyệt, giữ nguyên tài khoản bị khóa. */
  review(id: string, adminId: string, dto: ReviewWorkshopDto) {
    return this.prisma.$transaction(async (tx) => {
      const workshop = await tx.workshop.update({
        where: { id },
        data: {
          approvalStatus: dto.approvalStatus,
          approvedById: adminId,
          approvedAt: new Date(),
        },
      });
      if (dto.approvalStatus === WorkshopApproval.APPROVED) {
        await tx.user.updateMany({
          where: { id: workshop.ownerId, status: UserStatus.PENDING },
          data: { status: UserStatus.ACTIVE },
        });
      }
      return workshop;
    });
  }
}
