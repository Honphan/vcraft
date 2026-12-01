import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ImageProcessingService } from '../../storage/image-processing.service.js';
import { WorkshopsService } from '../workshops/workshops.service.js';
import { ArtworksService } from '../artworks/artworks.service.js';
import type {
  CreateBatchDto,
  CreateStepDto,
  UpdateBatchDto,
  UpdateStepDto,
} from './dto/production-batches.dto.js';

/** "DH-20261201-7F3A" */
function generateBatchCode(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `DH-${ymd}-${randomBytes(2).toString('hex').toUpperCase()}`;
}

@Injectable()
export class ProductionBatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workshops: WorkshopsService,
    private readonly artworks: ArtworksService,
    private readonly images: ImageProcessingService,
  ) {}

  // ───────────── Public: trang truy xuất khi quét QR ─────────────

  async traceByCode(batchCode: string) {
    const batch = await this.prisma.productionBatch.findFirst({
      where: { batchCode, publicVisible: true },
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
          include: { images: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
    if (!batch) throw new NotFoundException('Không tìm thấy lô sản phẩm');
    return batch;
  }

  // ───────────── Artisan ─────────────

  async listMine(ownerId: string) {
    const workshop = await this.workshops.requireOwnWorkshop(ownerId);
    return this.prisma.productionBatch.findMany({
      where: { artwork: { workshopId: workshop.id } },
      include: { artwork: { select: { id: true, title: true, slug: true } } },
      orderBy: { createdAt: 'desc' },
    });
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
          include: { images: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
  }

  async update(ownerId: string, id: string, dto: UpdateBatchDto) {
    await this.requireOwnBatch(ownerId, id);
    // TODO: tự gán startedAt / completedAt khi status đổi sang IN_PROGRESS / COMPLETED
    return this.prisma.productionBatch.update({ where: { id }, data: dto });
  }

  async addStep(ownerId: string, batchId: string, dto: CreateStepDto) {
    await this.requireOwnBatch(ownerId, batchId);
    return this.prisma.productionStep.create({ data: { ...dto, batchId } });
  }

  async updateStep(
    ownerId: string,
    batchId: string,
    stepId: string,
    dto: UpdateStepDto,
  ) {
    await this.requireOwnStep(ownerId, batchId, stepId);
    return this.prisma.productionStep.update({
      where: { id: stepId },
      data: dto,
    });
  }

  async removeStep(ownerId: string, batchId: string, stepId: string) {
    await this.requireOwnStep(ownerId, batchId, stepId);
    // TODO: xoá file ảnh minh chứng trong storage
    await this.prisma.productionStep.delete({ where: { id: stepId } });
  }

  async addStepImages(
    ownerId: string,
    batchId: string,
    stepId: string,
    files: Express.Multer.File[],
  ) {
    await this.requireOwnStep(ownerId, batchId, stepId);
    const start = await this.prisma.productionStepImage.count({
      where: { stepId },
    });
    const processed = await Promise.all(
      files.map((f) => this.images.processAndStore(f, `steps/${stepId}`)),
    );
    await this.prisma.productionStepImage.createMany({
      data: processed.map((img, i) => ({
        stepId,
        cloudinaryPublicId: img.key,
        url: img.url,
        sortOrder: start + i,
      })),
    });
    return this.prisma.productionStepImage.findMany({
      where: { stepId },
      orderBy: { sortOrder: 'asc' },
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

  private async requireOwnStep(ownerId: string, batchId: string, stepId: string) {
    await this.requireOwnBatch(ownerId, batchId);
    const step = await this.prisma.productionStep.findFirst({
      where: { id: stepId, batchId },
    });
    if (!step) throw new NotFoundException('Không tìm thấy công đoạn');
    return step;
  }
}
