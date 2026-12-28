import { Prisma } from '../../generated/prisma/client.js';
import { BatchStatus } from '../../generated/prisma/enums.js';
import { paginate } from '../../common/dto/paginated-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { STEP_IMAGE_LIMIT } from '../../storage/upload.config.js';
import { uploadGallery, workshopAccess } from '../../storage/gallery-upload.js';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import { WorkshopsService } from '../workshops/workshops.service.js';
import { ArtworksService } from '../artworks/artworks.service.js';
import type {
  CreateBatchDto,
  CreateStepDto,
  ListBatchesQueryDto,
  UpdateBatchDto,
  UpdateStepDto,
} from './dto/production-batches.dto.js';

const publicBatch = {
  publicVisible: true,
  artwork: {
    OR: [
      { status: 'PUBLISHED' },
      { status: 'ARCHIVED', firstPublishedAt: { not: null } },
    ],
    workshop: { approvalStatus: 'APPROVED' },
  },
} satisfies Prisma.ProductionBatchWhereInput;

const stepImages = {
  orderBy: { sortOrder: 'asc' },
  select: { id: true, stepId: true, url: true, alt: true, sortOrder: true },
} satisfies Prisma.ProductionStepImageFindManyArgs;

const traceImageUrl = (id: string) => `/api/v1/trace/images/${id}`;

/** "DH-20261201-7F3A" */
function generateBatchCode(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `DH-${ymd}-${randomBytes(2).toString('hex').toUpperCase()}`;
}

const lockedLog =
  'Lô đã hoàn thành nên nhật ký đã khoá, không thêm, sửa hay xoá được nữa';

const STATUS_ORDER: BatchStatus[] = [
  BatchStatus.PLANNED,
  BatchStatus.IN_PROGRESS,
  BatchStatus.COMPLETED,
];

@Injectable()
export class ProductionBatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly artworks: ArtworksService,
    private readonly images: ImageProcessingService,
  ) {}

  // ───────────── Public: trang truy xuất khi quét QR ─────────────

  async traceImage(id: string) {
    const image = await this.prisma.productionStepImage.findFirst({
      where: { id, step: { batch: publicBatch } },
      select: { cloudinaryPublicId: true },
    });
    if (!image) throw new NotFoundException('Không tìm thấy ảnh');
    return this.images.streamPrivate(image.cloudinaryPublicId);
  }

  async requirePublicBatch(batchCode: string) {
    const batch = await this.prisma.productionBatch.findFirst({
      where: { batchCode: batchCode.trim().toUpperCase(), ...publicBatch },
      select: { id: true, batchCode: true },
    });
    if (!batch) throw new NotFoundException('Không tìm thấy lô sản phẩm');
    return batch;
  }

  async traceByCode(batchCode: string) {
    const batch = await this.prisma.productionBatch.findFirst({
      // Mã lô chỉ gồm chữ hoa; khách gõ tay thường viết thường.
      where: { batchCode: batchCode.trim().toUpperCase(), ...publicBatch },
      include: {
        artwork: {
          include: {
            images: { orderBy: { sortOrder: 'asc' } },
            workshop: {
              select: {
                slug: true,
                name: true,
                story: true,
                address: true,
                latitude: true,
                longitude: true,
                owner: { select: { fullName: true } },
              },
            },
          },
        },
        steps: {
          orderBy: [{ occurredAt: 'asc' }, { sortOrder: 'asc' }],
          include: { images: stepImages },
        },
      },
    });
    if (!batch) throw new NotFoundException('Không tìm thấy lô sản phẩm');
    return batch;
  }

  // ───────────── Artisan ─────────────

  async listMine(
    ownerId: string,
    { page, limit, status, artworkId }: ListBatchesQueryDto,
  ) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    const where: Prisma.ProductionBatchWhereInput = {
      status,
      ...(artworkId && { artworkId }),
      artwork: { workshopId: workshop.id },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.productionBatch.findMany({
        where,
        include: { artwork: { select: { id: true, title: true, slug: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.productionBatch.count({ where }),
    ]);
    return paginate(items, total, page, limit);
  }

  async create(ownerId: string, dto: CreateBatchDto) {
    await this.artworks.requireOwnArtwork(ownerId, dto.artworkId);
    return this.prisma.productionBatch.create({
      data: { ...dto, batchCode: dto.batchCode ?? generateBatchCode() },
    });
  }

  async findMine(ownerId: string, id: string) {
    await this.requireOwnBatch(ownerId, id);
    return this.prisma.productionBatch.findUniqueOrThrow({
      where: { id },
      include: {
        artwork: { select: { id: true, title: true, slug: true } },
        steps: {
          orderBy: [{ occurredAt: 'asc' }, { sortOrder: 'asc' }],
          include: { images: stepImages },
        },
      },
    });
  }

  async update(ownerId: string, id: string, dto: UpdateBatchDto) {
    await this.requireOwnBatch(ownerId, id);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM production_batches WHERE id=${id}::uuid FOR UPDATE`;
      const batch = await tx.productionBatch.findUniqueOrThrow({
        where: { id },
      });
      const next = dto.status ?? batch.status;
      if (STATUS_ORDER.indexOf(next) < STATUS_ORDER.indexOf(batch.status))
        throw new ConflictException(
          'Không thể chuyển lô về trạng thái trước đó',
        );
      if (
        batch.status === BatchStatus.COMPLETED &&
        dto.quantity !== undefined &&
        dto.quantity !== batch.quantity
      )
        throw new ConflictException(
          'Lô đã hoàn thành, không đổi được số lượng',
        );
      if (
        next === BatchStatus.COMPLETED &&
        batch.status !== BatchStatus.COMPLETED &&
        !(await tx.productionStep.count({ where: { batchId: id } }))
      )
        throw new ConflictException(
          'Cần ghi ít nhất một công đoạn trước khi hoàn thành lô',
        );
      const now = new Date();
      return tx.productionBatch.update({
        where: { id },
        data: {
          ...dto,
          ...(dto.status &&
            next !== BatchStatus.PLANNED && {
              startedAt: batch.startedAt ?? now,
            }),
          ...(dto.status === BatchStatus.COMPLETED && {
            completedAt: batch.completedAt ?? now,
          }),
        },
      });
    });
  }

  /**
   * Khóa lô rồi kiểm tra nhật ký còn mở, để không ai sửa được công đoạn
   * trong lúc lô đang được chuyển sang hoàn thành.
   */
  private async lockOpenLog(tx: Prisma.TransactionClient, batchId: string) {
    const [batch] = await tx.$queryRaw<{ status: BatchStatus }[]>`
      SELECT status FROM production_batches WHERE id=${batchId}::uuid FOR UPDATE`;
    if (!batch) throw new NotFoundException('Không tìm thấy lô sản phẩm');
    if (batch.status === BatchStatus.COMPLETED)
      throw new ConflictException(lockedLog);
  }

  async addStep(ownerId: string, batchId: string, dto: CreateStepDto) {
    await this.requireOwnBatch(ownerId, batchId);
    return this.prisma.$transaction(async (tx) => {
      await this.lockOpenLog(tx, batchId);
      return tx.productionStep.create({ data: { ...dto, batchId } });
    });
  }

  async updateStep(
    ownerId: string,
    batchId: string,
    stepId: string,
    dto: UpdateStepDto,
  ) {
    await this.requireOwnStep(ownerId, batchId, stepId);
    return this.prisma.$transaction(async (tx) => {
      await this.lockOpenLog(tx, batchId);
      return tx.productionStep.update({ where: { id: stepId }, data: dto });
    });
  }

  async removeStep(ownerId: string, batchId: string, stepId: string) {
    await this.requireOwnStep(ownerId, batchId, stepId);
    const files = await this.prisma.$transaction(async (tx) => {
      await this.lockOpenLog(tx, batchId);
      await tx.$queryRaw`SELECT id FROM production_steps WHERE id=${stepId}::uuid AND batch_id=${batchId}::uuid FOR UPDATE`;
      const files = await tx.productionStepImage.findMany({
        where: { stepId },
        select: { cloudinaryPublicId: true },
      });
      await tx.productionStep.delete({ where: { id: stepId, batchId } });
      return files;
    });
    await Promise.allSettled(
      files.map((file) => this.images.removeReference(file.cloudinaryPublicId)),
    );
  }

  async addStepImages(
    user: AuthUser,
    batchId: string,
    id: string,
    files: Express.Multer.File[],
  ) {
    const where = { stepId: id };
    return uploadGallery(this.prisma, this.images, files, {
      parent: Prisma.sql`SELECT w.id FROM production_steps s JOIN production_batches b ON b.id=s.batch_id
        JOIN artworks a ON a.id=b.artwork_id JOIN workshops w ON w.id=a.workshop_id
        WHERE s.id=${id}::uuid AND s.batch_id=${batchId}::uuid AND ${workshopAccess(user)}`,
      folder: `steps/${id}`,
      limit: STEP_IMAGE_LIMIT,
      privateUrl: traceImageUrl,
      orders: async (db) => {
        // Chạy lại sau khi câu truy vấn cha đã khóa lô.
        const batch = await db.productionBatch.findUnique({
          where: { id: batchId },
          select: { status: true },
        });
        if (batch?.status === BatchStatus.COMPLETED)
          throw new ConflictException(lockedLog);
        return db.productionStepImage.findMany({
          where,
          select: { sortOrder: true },
        });
      },
      save: async (tx, rows) => {
        await tx.productionStepImage.createMany({
          data: rows.map((row) => ({ ...row, ...where })),
        });

        return tx.productionStepImage.findMany({
          where,
          ...stepImages,
        });
      },
    });
  }

  async requireOwnBatch(ownerId: string, batchId: string) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    const batch = await this.prisma.productionBatch.findFirst({
      where: { id: batchId, artwork: { workshopId: workshop.id } },
    });
    if (!batch) throw new NotFoundException('Không tìm thấy lô sản phẩm');
    return batch;
  }

  private async requireOwnStep(
    ownerId: string,
    batchId: string,
    stepId: string,
  ) {
    await this.requireOwnBatch(ownerId, batchId);
    const step = await this.prisma.productionStep.findFirst({
      where: { id: stepId, batchId },
    });
    if (!step) throw new NotFoundException('Không tìm thấy công đoạn');
    return step;
  }
}
