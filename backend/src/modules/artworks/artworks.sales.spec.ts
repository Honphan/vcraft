import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { vi } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import {
  ArtworkStatus,
  WorkshopApproval,
} from '../../generated/prisma/enums.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ImageProcessingService } from '../../storage/image-processing.service.js';
import type { WorkshopsService } from '../workshops/workshops.service.js';
import { ArtworksService } from './artworks.service.js';

const ownerId = '7058a6fc-d227-4d82-86de-160c7d5d5b0f';
const workshopId = '6f1eaa31-60ab-46d6-a822-4f109f7ada9b';
const artworkId = '595a8d95-626d-438f-b0bd-5aa8e1f88d3d';
const initial = {
  id: artworkId,
  workshop: { approvalStatus: WorkshopApproval.APPROVED },
  workshopId,
  saleEnabled: false,
  stockQuantity: 5,
  status: ArtworkStatus.DRAFT,
  firstPublishedAt: null,
  displayPrice: new Prisma.Decimal('120000.00') as Prisma.Decimal | null,
};

function setup(overrides: Partial<typeof initial> = {}) {
  const artwork = { ...initial, ...overrides };
  const tx = {
    $queryRaw: vi
      .fn()
      .mockResolvedValueOnce([
        { id: workshopId, approvalStatus: WorkshopApproval.APPROVED },
      ])
      .mockResolvedValue([{ id: artworkId }]),
    artwork: {
      findUniqueOrThrow: vi.fn().mockResolvedValue(artwork),
      update: vi.fn().mockResolvedValue(artwork),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      create: vi.fn().mockResolvedValue(artwork),
    },
  };
  const prisma = {
    $transaction: vi
      .fn()
      .mockImplementation(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    artwork: { findFirst: vi.fn().mockResolvedValue(artwork) },
  };
  const service = new ArtworksService(
    prisma as unknown as PrismaService,
    {} as WorkshopsService,
    {} as ImageProcessingService,
  );
  return { service, prisma, tx, artwork };
}

describe('Artwork sale price invariants', () => {
  it('records the first public date when publishing a draft artwork', async () => {
    const { service, tx } = setup();
    await service.update(ownerId, artworkId, {
      status: ArtworkStatus.PUBLISHED,
    });
    expect(tx.artwork.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: ArtworkStatus.PUBLISHED,
          firstPublishedAt: expect.any(Date),
        },
      }),
    );
  });

  it('sets the first public date when creating an already-published artwork', async () => {
    const { service, tx } = setup();
    await service.create(ownerId, {
      title: 'Tranh mới',
      status: ArtworkStatus.PUBLISHED,
    });
    expect(tx.artwork.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ArtworkStatus.PUBLISHED,
          firstPublishedAt: expect.any(Date),
        }),
      }),
    );
  });

  it('enables direct sales using the current DB price when no new price is supplied', async () => {
    const { service, tx } = setup();
    await service.update(ownerId, artworkId, { saleEnabled: true });
    expect(tx.artwork.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { saleEnabled: true } }),
    );
  });

  it('uses the requested new price rather than an invalid DB price', async () => {
    const { service, tx } = setup({ displayPrice: null });
    await service.update(ownerId, artworkId, {
      saleEnabled: true,
      displayPrice: 50000,
    });
    expect(tx.artwork.update).toHaveBeenCalledOnce();
  });

  it.each([null, new Prisma.Decimal(0)])(
    'rejects enabling sales when the stored price is %j',
    async (displayPrice) => {
      const { service, tx } = setup({ displayPrice });
      await expect(
        service.update(ownerId, artworkId, { saleEnabled: true }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.artwork.update).not.toHaveBeenCalled();
    },
  );

  it.each([0, null])(
    'rejects price-only update %j when direct sales are already enabled',
    async (displayPrice) => {
      const { service, tx } = setup({ saleEnabled: true });
      await expect(
        service.update(ownerId, artworkId, { displayPrice }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.artwork.update).not.toHaveBeenCalled();
    },
  );

  it('allows a valid price-only update while direct sales are enabled', async () => {
    const { service, tx } = setup({ saleEnabled: true });
    await service.update(ownerId, artworkId, { displayPrice: 200000 });
    expect(tx.artwork.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { displayPrice: 200000 } }),
    );
  });

  it('allows switching sales off and clearing the price in the same request', async () => {
    const { service, tx } = setup({ saleEnabled: true });
    await service.update(ownerId, artworkId, {
      saleEnabled: false,
      displayPrice: null,
    });
    expect(tx.artwork.update).toHaveBeenCalledOnce();
  });

  it('rejects creation with sales enabled and no valid price', async () => {
    const { service, tx } = setup();
    await expect(
      service.create(ownerId, { title: 'Tranh mới', saleEnabled: true }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.artwork.create).not.toHaveBeenCalled();
  });

  it('creates a sale-enabled artwork with a valid price without supplying stock', async () => {
    const { service, tx } = setup();
    await service.create(ownerId, {
      title: 'Tranh mới',
      saleEnabled: true,
      displayPrice: 125000,
    });
    expect(tx.artwork.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          workshopId,
          saleEnabled: true,
          displayPrice: 125000,
        }),
      }),
    );
    expect(tx.artwork.create.mock.calls[0][0].data).not.toHaveProperty(
      'stockQuantity',
    );
  });

  it('rejects writes when the caller has no workshop', async () => {
    const { service, tx } = setup();
    tx.$queryRaw.mockReset().mockResolvedValueOnce([]);
    await expect(
      service.update(ownerId, artworkId, { saleEnabled: true }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.artwork.findUniqueOrThrow).not.toHaveBeenCalled();
    expect(tx.artwork.update).not.toHaveBeenCalled();
  });

  it('rejects an artwork outside the caller workshop before reading or changing it', async () => {
    const { service, tx } = setup();
    tx.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([
        { id: workshopId, approvalStatus: WorkshopApproval.APPROVED },
      ])
      .mockResolvedValueOnce([]);
    await expect(
      service.update(ownerId, artworkId, { displayPrice: 50000 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.artwork.findUniqueOrThrow).not.toHaveBeenCalled();
    expect(tx.artwork.update).not.toHaveBeenCalled();
  });

  it('locks ownership and the artwork before reading price in a bounded transaction', async () => {
    const { service, prisma, tx } = setup();
    await service.update(ownerId, artworkId, { saleEnabled: true });
    const [workshopLock, artworkLock] = tx.$queryRaw.mock.calls;
    expect(workshopLock[0].join(' ')).toMatch(/workshops[\s\S]*FOR UPDATE/i);
    expect(workshopLock).toContain(ownerId);
    expect(artworkLock[0].join(' ')).toMatch(/artworks[\s\S]*FOR UPDATE/i);
    expect(artworkLock).toEqual(
      expect.arrayContaining([artworkId, workshopId]),
    );
    expect(tx.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      tx.artwork.findUniqueOrThrow.mock.invocationCallOrder[0],
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        isolationLevel: 'ReadCommitted',
        maxWait: 5000,
        timeout: 10000,
      }),
    );
  });
});

describe('Artwork inventory adjustments', () => {
  it('adds stock atomically and protects against Int overflow', async () => {
    const { service, tx } = setup();
    await service.adjustInventory(
      { id: ownerId, role: 'ARTISAN', email: 'owner@test.invalid' },
      artworkId,
      { delta: 10 },
    );
    expect(tx.artwork.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: artworkId,
          stockQuantity: { lte: 2147483637 },
        }),
        data: { stockQuantity: { increment: 10 } },
      }),
    );
  });

  it('subtracts only when the current DB stock is sufficient', async () => {
    const { service, tx } = setup();
    await service.adjustInventory(
      { id: ownerId, role: 'ARTISAN', email: 'owner@test.invalid' },
      artworkId,
      { delta: -3 },
    );
    expect(tx.artwork.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: artworkId,
          stockQuantity: { gte: 3 },
        }),
        data: { stockQuantity: { increment: -3 } },
      }),
    );
  });

  it.each([-6, 2147483647])(
    'returns 409 when conditional stock update %j would underflow or overflow',
    async (delta) => {
      const { service, tx } = setup();
      tx.artwork.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        service.adjustInventory(
          { id: ownerId, role: 'ARTISAN', email: 'owner@test.invalid' },
          artworkId,
          { delta },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(tx.artwork.update).not.toHaveBeenCalled();
    },
  );

  it('returns the new inventory snapshot rather than the value read before adjustment', async () => {
    const { service, tx, artwork } = setup();
    const updated = { ...artwork, stockQuantity: 15 };
    tx.artwork.findUniqueOrThrow
      .mockResolvedValueOnce(artwork)
      .mockResolvedValueOnce(updated);
    await expect(
      service.adjustInventory(
        { id: ownerId, role: 'ARTISAN', email: 'owner@test.invalid' },
        artworkId,
        { delta: 10 },
      ),
    ).resolves.toMatchObject({ stockQuantity: 15 });
  });

  it('cannot adjust stock for another workshop artwork', async () => {
    const { service, tx } = setup();
    tx.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([
        { id: workshopId, approvalStatus: WorkshopApproval.APPROVED },
      ])
      .mockResolvedValueOnce([]);
    await expect(
      service.adjustInventory(
        { id: ownerId, role: 'ARTISAN', email: 'owner@test.invalid' },
        artworkId,
        { delta: 1 },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.artwork.updateMany).not.toHaveBeenCalled();
  });
});

describe('Public artwork lookup compatibility', () => {
  it.each([
    [artworkId, { id: artworkId }],
    ['dam-cuoi-chuot', { slug: 'dam-cuoi-chuot' }],
  ])(
    'supports %s while protecting unpublished or unapproved resources',
    async (identifier, selector) => {
      const { service, prisma } = setup();
      await service.findPublic(identifier as string);
      expect(prisma.artwork.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            ...selector,
            status: ArtworkStatus.PUBLISHED,
            workshop: {
              approvalStatus: WorkshopApproval.APPROVED,
              owner: { status: 'ACTIVE' },
            },
          },
          include: expect.objectContaining({
            workshop: {
              select: expect.objectContaining({ approvalStatus: true }),
            },
          }),
        }),
      );
    },
  );

  it('returns 404 for an unavailable public artwork', async () => {
    const { service, prisma } = setup();
    prisma.artwork.findFirst.mockResolvedValueOnce(null);
    await expect(service.findPublic(artworkId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
