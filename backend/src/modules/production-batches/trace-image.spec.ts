import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ImageProcessingService } from '../../storage/image-processing.service.js';
import type { WorkshopsService } from '../workshops/workshops.service.js';
import type { ArtworksService } from '../artworks/artworks.service.js';
import { ProductionBatchesService } from './production-batches.service.js';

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
            status: { in: ['PUBLISHED', 'ARCHIVED'] },
            workshop: { approvalStatus: 'APPROVED' },
          },
        },
      },
    },
    select: { cloudinaryPublicId: true },
  });
});
