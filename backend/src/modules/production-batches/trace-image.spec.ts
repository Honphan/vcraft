import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ImageProcessingService } from '../../storage/image-processing.service.js';
import type { WorkshopsService } from '../workshops/workshops.service.js';
import type { ArtworksService } from '../artworks/artworks.service.js';
import { ProductionBatchesService } from './production-batches.service.js';

it('chỉ cho truy xuất tranh đang công khai hoặc đã từng được công khai', async () => {
  const findFirst = vi
    .fn()
    .mockResolvedValue({ batchCode: 'DH-20261224-AA01' });
  const service = new ProductionBatchesService(
    { productionBatch: { findFirst } } as unknown as PrismaService,
    {} as WorkshopsService,
    {} as ArtworksService,
    {} as ImageProcessingService,
  );

  await service.traceByCode('DH-20261224-AA01');

  expect(findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        batchCode: 'DH-20261224-AA01',
        publicVisible: true,
        artwork: {
          OR: [
            { status: 'PUBLISHED' },
            { status: 'ARCHIVED', firstPublishedAt: { not: null } },
          ],
          workshop: { approvalStatus: 'APPROVED' },
        },
      },
    }),
  );
});

it('kiểm tra lại cả lô, tranh và xưởng khi gọi lại cùng URL ảnh', async () => {
  const findFirst = vi
    .fn()
    .mockResolvedValueOnce({ cloudinaryPublicId: 'asset' })
    .mockResolvedValueOnce(null);
  const streamPrivate = vi.fn().mockResolvedValue('stream');
  const service = new ProductionBatchesService(
    { productionStepImage: { findFirst } } as unknown as PrismaService,
    {} as WorkshopsService,
    {} as ArtworksService,
    { streamPrivate } as unknown as ImageProcessingService,
  );
  await expect(service.traceImage('id')).resolves.toBe('stream');
  await expect(service.traceImage('id')).rejects.toMatchObject({ status: 404 });
  expect(streamPrivate).toHaveBeenCalledTimes(1);
  expect(findFirst).toHaveBeenLastCalledWith({
    where: {
      id: 'id',
      step: {
        batch: {
          publicVisible: true,
          artwork: {
            OR: [
              { status: 'PUBLISHED' },
              { status: 'ARCHIVED', firstPublishedAt: { not: null } },
            ],
            workshop: { approvalStatus: 'APPROVED' },
          },
        },
      },
    },
    select: { cloudinaryPublicId: true },
  });
});
