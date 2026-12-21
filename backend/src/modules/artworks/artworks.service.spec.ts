import { ConflictException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ImageProcessingService } from '../../storage/image-processing.service.js';
import type { WorkshopsService } from '../workshops/workshops.service.js';
import { ArtworksService } from './artworks.service.js';

describe('ArtworksService.remove', () => {
  const ownerId = 'owner-id';
  const artworkId = 'artwork-id';
  const workshopId = 'workshop-id';

  function setup() {
    const prisma = {
      $transaction: vi.fn((callback) => callback(prisma)),
      $queryRaw: vi.fn(),
      productionStepImage: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ cloudinaryPublicId: 'steps/file' }]),
      },
      artwork: {
        findFirst: vi.fn().mockResolvedValue({ id: artworkId, workshopId }),
        delete: vi.fn().mockResolvedValue({ id: artworkId }),
      },
      artworkImage: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { cloudinaryPublicId: 'artworks/image-1' },
            { cloudinaryPublicId: 'artworks/image-2' },
          ]),
      },
    };
    const workshops = {
      requireOwnWorkshop: vi.fn().mockResolvedValue({ id: workshopId }),
    };
    const images = {
      remove: vi.fn().mockResolvedValue(undefined),
      removeReference: vi.fn(),
    };
    const service = new ArtworksService(
      prisma as unknown as PrismaService,
      workshops as unknown as WorkshopsService,
      images as unknown as ImageProcessingService,
    );
    return { service, prisma, workshops, images };
  }

  it('xóa tác phẩm thuộc xưởng của người gọi và dọn ảnh khi chưa có đơn hàng', async () => {
    const { service, prisma, workshops, images } = setup();

    await expect(service.remove(ownerId, artworkId)).resolves.toBeUndefined();

    expect(workshops.requireOwnWorkshop).toHaveBeenCalledWith(ownerId);
    expect(prisma.artwork.findFirst).toHaveBeenCalledWith({
      where: { id: artworkId, workshopId },
    });
    expect(prisma.artwork.delete).toHaveBeenCalledWith({
      where: { id: artworkId },
    });
    expect(prisma.artworkImage.findMany).toHaveBeenCalledWith({
      where: { artworkId },
      select: { cloudinaryPublicId: true },
    });
    expect(images.remove).toHaveBeenCalledTimes(2);
    expect(images.remove).toHaveBeenCalledWith('artworks/image-1');
    expect(images.remove).toHaveBeenCalledWith('artworks/image-2');
    expect(images.removeReference).toHaveBeenCalledWith('steps/file');
  });

  it('chỉ dọn ảnh sau khi thao tác xóa DB hoàn tất thành công', async () => {
    const { service, prisma, images } = setup();
    let finishDelete!: () => void;
    prisma.artwork.delete.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishDelete = () => resolve({ id: artworkId });
        }),
    );

    const pendingRemove = service.remove(ownerId, artworkId);
    await vi.waitFor(() => {
      expect(prisma.artwork.delete).toHaveBeenCalledTimes(1);
    });

    expect(images.remove).not.toHaveBeenCalled();
    finishDelete();
    await pendingRemove;
    expect(images.remove).toHaveBeenCalledTimes(2);
  });

  it('trả 409 rõ lý do khi FK đơn hàng chặn xóa, kể cả đơn vừa tạo đồng thời', async () => {
    const { service, prisma, images } = setup();
    prisma.artwork.delete.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Foreign key violation', {
        code: 'P2003',
        clientVersion: 'test',
        meta: { modelName: 'Artwork' },
      }),
    );

    const error = await service
      .remove(ownerId, artworkId)
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getStatus()).toBe(409);
    expect((error as ConflictException).message).toBe(
      'Tác phẩm đã có trong đơn hàng nên không thể xóa. Hãy chuyển sang trạng thái lưu trữ để ngừng trưng bày.',
    );
    expect(prisma.artwork.delete).toHaveBeenCalledTimes(1);
    expect(images.remove).not.toHaveBeenCalled();
  });

  it('không xóa tác phẩm không tồn tại hoặc thuộc xưởng khác', async () => {
    const { service, prisma, images } = setup();
    prisma.artwork.findFirst.mockResolvedValue(null);

    await expect(service.remove(ownerId, artworkId)).rejects.toThrow(
      NotFoundException,
    );

    expect(prisma.artworkImage.findMany).not.toHaveBeenCalled();
    expect(prisma.artwork.delete).not.toHaveBeenCalled();
    expect(images.remove).not.toHaveBeenCalled();
  });

  it('không xóa khi người gọi không có xưởng', async () => {
    const { service, prisma, workshops, images } = setup();
    workshops.requireOwnWorkshop.mockRejectedValue(
      new NotFoundException('Bạn chưa có xưởng'),
    );

    await expect(service.remove(ownerId, artworkId)).rejects.toThrow(
      NotFoundException,
    );

    expect(prisma.artwork.findFirst).not.toHaveBeenCalled();
    expect(prisma.artworkImage.findMany).not.toHaveBeenCalled();
    expect(prisma.artwork.delete).not.toHaveBeenCalled();
    expect(images.remove).not.toHaveBeenCalled();
  });

  it('giữ nguyên các lỗi DB khác để handler chuẩn xử lý', async () => {
    const { service, prisma, images } = setup();
    const error = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: 'test',
    });
    prisma.artwork.delete.mockRejectedValue(error);

    await expect(service.remove(ownerId, artworkId)).rejects.toBe(error);
    expect(images.remove).not.toHaveBeenCalled();
  });
});
