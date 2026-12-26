import type { AuthUser } from '../../common/types/auth-user.js';
import { uploadGallery, workshopAccess } from '../../storage/gallery-upload.js';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { paginate } from '../../common/dto/paginated-response.js';
import { openWorkshop } from '../../common/utils/open-workshop.js';
import { searchIds } from '../../common/utils/search.js';
import { uniqueSlug } from '../../common/utils/slugify.js';
import { Prisma } from '../../generated/prisma/client.js';
import { UserStatus, WorkshopApproval } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import type {
  AdminListWorkshopsQueryDto,
  BankAccountDto,
  CreateCertificateDto,
  CreateWorkshopDto,
  ListWorkshopsQueryDto,
  ReviewWorkshopDto,
  UpdateWorkshopDto,
} from './dto/workshops.dto.js';

const MAX_CERTIFICATES = 10;

/** Trường nội bộ, không trả ra trang công khai. */
const internalFields = {
  approvedById: true,
  reviewNote: true,
} satisfies Prisma.WorkshopOmit;

/** PrismaService ẩn sẵn các trường này; chỉ chủ xưởng xin lại đủ. */
const ownerOnlyFields = {
  contactPhone: false,
  bankBin: false,
  bankAccountNumber: false,
  bankAccountHolder: false,
} satisfies Prisma.WorkshopOmit;

const certificateSelect = {
  id: true,
  name: true,
  issuer: true,
  issuedOn: true,
  imageUrl: true,
  verifiedAt: true,
} satisfies Prisma.WorkshopCertificateSelect;

const ownCertificates = {
  select: certificateSelect,
  orderBy: { createdAt: 'asc' },
} satisfies Prisma.Workshop$certificatesArgs;

@Injectable()
export class WorkshopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImageProcessingService,
  ) {}

  // ───────────── Public ─────────────

  async listPublic(query: ListWorkshopsQueryDto) {
    const where: Prisma.WorkshopWhereInput = {
      ...openWorkshop,
      ...(query.visiting && { visitingEnabled: query.visiting === 'true' }),
      id: await this.searchByName(query.q),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.workshop.findMany({
        where,
        omit: internalFields,
        include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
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
        ...openWorkshop,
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
      where: { slug, ...openWorkshop },
      omit: internalFields,
      include: {
        owner: { select: { fullName: true } },
        images: { orderBy: { sortOrder: 'asc' } },
        certificates: {
          ...ownCertificates,
          where: { verifiedAt: { not: null } },
        },
        artworks: {
          where: { status: 'PUBLISHED' },
          include: {
            batches: {
              where: { publicVisible: true },
              select: { batchCode: true, status: true, completedAt: true },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!workshop) throw new NotFoundException('Không tìm thấy xưởng');
    return workshop;
  }

  private searchByName(q?: string) {
    return searchIds(this.prisma, q, Prisma.sql`workshops t`, [
      Prisma.sql`t.name`,
    ]);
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
      omit: ownerOnlyFields,
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        certificates: ownCertificates,
      },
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

  async setBankAccount(ownerId: string, dto: BankAccountDto) {
    const { id } = await this.requireOwnWorkshop(ownerId);
    await this.prisma.workshop.update({
      where: { id },
      data: {
        bankBin: dto.bankBin,
        bankAccountNumber: dto.accountNumber,
        bankAccountHolder: dto.accountHolder,
      },
    });
    return this.findMine(ownerId);
  }

  /** Không gỡ khi còn khách đang chờ chuyển tiền vào tài khoản này. */
  async removeBankAccount(ownerId: string) {
    const { id } = await this.requireOwnWorkshop(ownerId);
    await this.prisma.$transaction(async (tx) => {
      // Cùng khóa với checkout, nên không có đơn mới chen vào giữa.
      await tx.$queryRaw`SELECT id FROM workshops WHERE id=${id}::uuid FOR UPDATE`;
      const waiting = await tx.order.count({
        where: {
          workshopId: id,
          paymentMethod: 'BANK_TRANSFER',
          paymentStatus: 'UNPAID',
          status: { in: ['PENDING', 'CONFIRMED'] },
        },
      });
      if (waiting)
        throw new ConflictException(
          `Còn ${waiting} đơn chuyển khoản chưa thanh toán, hãy xử lý xong trước khi gỡ tài khoản`,
        );
      await tx.workshop.update({
        where: { id },
        data: {
          bankBin: null,
          bankAccountNumber: null,
          bankAccountHolder: null,
        },
      });
    });
    return this.findMine(ownerId);
  }

  async resubmit(ownerId: string) {
    const { id } = await this.requireOwnWorkshop(ownerId);
    const { count } = await this.prisma.workshop.updateMany({
      where: { id, approvalStatus: WorkshopApproval.REJECTED },
      data: { approvalStatus: WorkshopApproval.PENDING },
    });
    if (!count)
      throw new ConflictException('Chỉ gửi duyệt lại được hồ sơ bị từ chối');
    return this.findMine(ownerId);
  }

  // ───────────── Chứng nhận chất lượng ─────────────

  async addCertificate(ownerId: string, dto: CreateCertificateDto) {
    const { id: workshopId } = await this.requireOwnWorkshop(ownerId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM workshops WHERE id=${workshopId}::uuid FOR UPDATE`;
      if (
        (await tx.workshopCertificate.count({ where: { workshopId } })) >=
        MAX_CERTIFICATES
      )
        throw new ConflictException(
          `Mỗi xưởng lưu tối đa ${MAX_CERTIFICATES} chứng nhận`,
        );
      return tx.workshopCertificate.create({
        data: { ...dto, workshopId },
        select: certificateSelect,
      });
    });
  }

  private async requireOwnCertificate(ownerId: string, id: string) {
    const certificate = await this.prisma.workshopCertificate.findFirst({
      where: { id, workshop: { ownerId } },
      select: { id: true, workshopId: true, imageKey: true },
    });
    if (!certificate) throw new NotFoundException('Không tìm thấy chứng nhận');
    return certificate;
  }

  /** Đổi ảnh thì BQL phải xác minh lại. */
  async setCertificateImage(
    ownerId: string,
    id: string,
    file: Express.Multer.File,
  ) {
    const { workshopId, imageKey } = await this.requireOwnCertificate(
      ownerId,
      id,
    );
    const stored = await this.images.storeGalleryImage(
      await this.images.validateImage(file),
      `workshops/${workshopId}/certificates`,
    );
    const { count } = await this.prisma.workshopCertificate
      .updateMany({
        where: { id, imageKey },
        data: {
          imageKey: stored.key,
          imageUrl: stored.url,
          verifiedAt: null,
          verifiedById: null,
        },
      })
      .catch(async (error: unknown) => {
        await this.images.remove(stored.key);
        throw error;
      });
    if (!count) {
      await this.images.remove(stored.key);
      throw new ConflictException('Chứng nhận vừa thay đổi, vui lòng tải lại');
    }
    if (imageKey) await this.images.remove(imageKey);
    return this.prisma.workshopCertificate.findUniqueOrThrow({
      where: { id },
      select: certificateSelect,
    });
  }

  async removeCertificate(ownerId: string, id: string) {
    await this.requireOwnCertificate(ownerId, id);
    const { imageKey } = await this.prisma.workshopCertificate.delete({
      where: { id },
    });
    if (imageKey) await this.images.remove(imageKey);
  }

  verifyCertificate(adminId: string, id: string, verified: boolean) {
    return this.prisma.workshopCertificate.update({
      where: { id },
      data: {
        verifiedAt: verified ? new Date() : null,
        verifiedById: verified ? adminId : null,
      },
      select: certificateSelect,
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
      id: await this.searchByName(query.q),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.workshop.findMany({
        where,
        omit: { contactPhone: false },
        include: {
          owner: {
            select: { id: true, email: true, fullName: true, status: true },
          },
          images: { orderBy: { sortOrder: 'asc' } },
          certificates: ownCertificates,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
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
          reviewNote:
            dto.approvalStatus === WorkshopApproval.REJECTED ? dto.note : null,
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
