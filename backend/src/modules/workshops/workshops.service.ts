import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import { uniqueSlug } from '../../common/utils/slugify.js';
import type { Prisma } from '../../generated/prisma/client.js';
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

  async addImages(ownerId: string, files: Express.Multer.File[]) {
    const workshop = await this.requireOwnWorkshop(ownerId);
    const start = await this.prisma.workshopImage.count({
      where: { workshopId: workshop.id },
    });
    const processed = await Promise.all(
      files.map((f) =>
        this.images.processAndStore(f, `workshops/${workshop.id}`),
      ),
    );
    await this.prisma.workshopImage.createMany({
      data: processed.map((img, i) => ({
        workshopId: workshop.id,
        cloudinaryPublicId: img.key,
        url: img.url,
        sortOrder: start + i,
      })),
    });
    return this.findMine(ownerId);
  }

  async removeImage(ownerId: string, imageId: string) {
    const workshop = await this.requireOwnWorkshop(ownerId);
    const image = await this.prisma.workshopImage.findFirst({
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
          owner: { select: { id: true, email: true, fullName: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.workshop.count({ where }),
    ]);
    return paginate(items, total, query.page, query.limit);
  }

  /** Duyệt xưởng; khi APPROVED thì kích hoạt luôn tài khoản chủ xưởng. */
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
        await tx.user.update({
          where: { id: workshop.ownerId },
          data: { status: UserStatus.ACTIVE },
        });
      }
      return workshop;
    });
  }
}
