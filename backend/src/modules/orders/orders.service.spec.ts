import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { vi } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import {
  ArtworkStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  WorkshopApproval,
} from '../../generated/prisma/enums.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateOrderDto } from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';

const buyerId = '7058a6fc-d227-4d82-86de-160c7d5d5b0f';
const workshopId = '6f1eaa31-60ab-46d6-a822-4f109f7ada9b';
const artworkId = '595a8d95-626d-438f-b0bd-5aa8e1f88d3d';
const secondArtworkId = '695a8d95-626d-438f-b0bd-5aa8e1f88d3d';
const orderId = 'd3376bb8-2607-447d-8693-b42e51fa2cf8';
const key = 'checkout-service-001';

interface TestArtwork {
  id: string;
  workshopId: string;
  status: ArtworkStatus;
  saleEnabled: boolean;
  stockQuantity: number;
  displayPrice: Prisma.Decimal | null;
}

interface TestOrderItem {
  id: string;
  orderId: string;
  artworkId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

function payload(overrides: Partial<CreateOrderDto> = {}): CreateOrderDto {
  return {
    receiverName: 'Nguyễn Văn A',
    receiverPhone: '0900000000',
    deliveryAddress: 'Hà Nội',
    paymentMethod: PaymentMethod.COD,
    note: null,
    items: [{ artworkId, quantity: 2 }],
    ...overrides,
  };
}

function fingerprint(dto: CreateOrderDto = payload()) {
  return createHash('sha256')
    .update(
      JSON.stringify({
        items: dto.items
          .map(({ artworkId: id, quantity }) => ({
            artworkId: id.toLowerCase(),
            quantity,
          }))
          .sort((a, b) => a.artworkId.localeCompare(b.artworkId)),
        receiverName: dto.receiverName.trim(),
        receiverPhone: dto.receiverPhone.trim(),
        deliveryAddress: dto.deliveryAddress.trim(),
        note: dto.note?.trim() || null,
        paymentMethod: dto.paymentMethod,
      }),
      'utf8',
    )
    .digest('hex');
}

function storedOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: orderId,
    orderCode: 'VC-TEST-001',
    buyerId,
    workshopId,
    workshop: { name: 'Xưởng Mẫu', slug: 'xuong-mau' },
    receiverName: 'Nguyễn Văn A',
    receiverPhone: '0900000000',
    deliveryAddress: 'Hà Nội',
    note: null,
    shippingFee: new Prisma.Decimal(30000),
    totalAmount: new Prisma.Decimal(530000),
    status: OrderStatus.PENDING,
    paymentMethod: PaymentMethod.COD,
    paymentStatus: PaymentStatus.UNPAID,
    idempotencyKey: key,
    requestFingerprint: fingerprint(),
    expiresAt: new Date('2026-12-19T00:00:00.000Z'),
    confirmedAt: null,
    paidAt: null,
    cancelledAt: null,
    cancelReason: null,
    createdAt: new Date('2026-12-18T00:00:00.000Z'),
    updatedAt: new Date('2026-12-18T00:00:00.000Z'),
    items: [
      {
        id: 'aa665251-e78b-4dd2-a060-b39b361f5bee',
        orderId,
        artworkId,
        quantity: 2,
        unitPrice: new Prisma.Decimal(250000),
        lineTotal: new Prisma.Decimal(500000),
      },
    ],
    ...overrides,
  };
}

function setup(rows?: Partial<TestArtwork>[]) {
  const artworks: TestArtwork[] = (rows ?? [{}]).map((row) => ({
    id: artworkId,
    workshopId,
    status: ArtworkStatus.PUBLISHED,
    saleEnabled: true,
    stockQuantity: 5,
    displayPrice: new Prisma.Decimal(250000),
    ...row,
  }));
  const items: TestOrderItem[] = [];
  let orderData: Record<string, unknown> = {};
  const tx = {
    $queryRaw: vi
      .fn()
      .mockImplementation((query: TemplateStringsArray | Prisma.Sql) =>
        (Array.isArray(query) ? query : (query as Prisma.Sql).strings)
          .join(' ')
          .includes('workshops')
          ? [
              {
                id: workshopId,
                approvalStatus: WorkshopApproval.APPROVED,
                ownerStatus: 'ACTIVE',
              },
            ]
          : artworks.map(({ id }) => ({ id })),
      ),
    artwork: {
      findMany: vi
        .fn()
        .mockImplementation(({ select }: { select?: unknown }) =>
          artworks.map((row) =>
            select ? { id: row.id, workshopId: row.workshopId } : { ...row },
          ),
        ),
      updateMany: vi
        .fn()
        .mockImplementation(
          ({
            where,
            data,
          }: {
            where: { id: string; stockQuantity: { gte: number } };
            data: { stockQuantity: { decrement: number } };
          }) => {
            const row = artworks.find(({ id }) => id === where.id);
            if (!row || row.stockQuantity < where.stockQuantity.gte)
              return { count: 0 };
            row.stockQuantity -= data.stockQuantity.decrement;
            return { count: 1 };
          },
        ),
    },
    order: {
      create: vi
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) => {
          orderData = data;
          return { id: orderId };
        }),
      update: vi
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          storedOrder({ ...orderData, ...data, items }),
        ),
    },
    orderItem: {
      create: vi
        .fn()
        .mockImplementation(({ data }: { data: Omit<TestOrderItem, 'id'> }) => {
          const item = { id: `item-${items.length + 1}`, ...data };
          items.push(item);
          return item;
        }),
    },
  };
  const prisma = {
    order: { findUnique: vi.fn().mockResolvedValue(null) },
    $transaction: vi
      .fn()
      .mockImplementation(
        async (callback: (client: typeof tx) => Promise<unknown>) => {
          const stocks = artworks.map(({ stockQuantity }) => stockQuantity);
          const itemCount = items.length;
          try {
            return await callback(tx);
          } catch (error) {
            artworks.forEach((row, index) => {
              row.stockQuantity = stocks[index];
            });
            items.splice(itemCount);
            throw error;
          }
        },
      ),
  };
  const service = new OrdersService(prisma as unknown as PrismaService);
  return { service, prisma, tx, artworks, items };
}

describe('Checkout snapshots and transaction boundary', () => {
  it('creates one PENDING order, snapshots DB prices and fee, then decrements stock once', async () => {
    const { service, tx, artworks, prisma } = setup();
    const { created, order } = await service.create(buyerId, payload(), key);
    expect(created).toBe(true);
    expect(order).toMatchObject({
      id: orderId,
      buyerId,
      workshopId,
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      totalAmount: '530000.00',
      shippingFee: '30000.00',
      items: [
        expect.objectContaining({
          quantity: 2,
          unitPrice: '250000.00',
          lineTotal: '500000.00',
        }),
      ],
    });
    expect(artworks[0].stockQuantity).toBe(3);
    expect(tx.artwork.updateMany).toHaveBeenCalledOnce();
    expect(tx.artwork.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: artworkId,
          stockQuantity: { gte: 2 },
        }),
        data: { stockQuantity: { decrement: 2 } },
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        isolationLevel: 'ReadCommitted',
        maxWait: 5000,
        timeout: 10000,
      }),
    );
    const data = tx.order.create.mock.calls[0][0].data;
    expect(data.idempotencyKey).toBe(key);
    expect(data.requestFingerprint).toBe(fingerprint());
    expect(
      (data.expiresAt as Date).getTime() - (data.createdAt as Date).getTime(),
    ).toBe(24 * 60 * 60 * 1000);
    expect(order).not.toHaveProperty('idempotencyKey');
    expect(order).not.toHaveProperty('requestFingerprint');
    expect(Object.keys(order).sort()).toEqual(
      [
        'id',
        'orderCode',
        'buyerId',
        'workshopId',
        'workshop',
        'receiverName',
        'receiverPhone',
        'deliveryAddress',
        'note',
        'shippingFee',
        'totalAmount',
        'status',
        'paymentMethod',
        'paymentStatus',
        'bankTransfer',
        'refund',
        'expiresAt',
        'confirmedAt',
        'paidAt',
        'cancelledAt',
        'cancelReason',
        'createdAt',
        'updatedAt',
        'items',
      ].sort(),
    );
  });

  it('uses Decimal arithmetic for fractional unit prices', async () => {
    const { service } = setup([{ displayPrice: new Prisma.Decimal('0.10') }]);
    const { order } = await service.create(
      buyerId,
      payload({ items: [{ artworkId, quantity: 3 }] }),
      key,
    );
    expect(order.totalAmount).toBe('30000.30');
    expect(order.items[0].lineTotal).toBe('0.30');
  });

  it('reserves unique order identity before locking workshop and artworks', async () => {
    const { service, tx } = setup();
    await service.create(buyerId, payload(), key);
    expect(tx.order.create.mock.invocationCallOrder[0]).toBeLessThan(
      tx.$queryRaw.mock.invocationCallOrder[0],
    );
    const locks = tx.$queryRaw.mock.calls.map(([query]) =>
      (Array.isArray(query) ? query : (query as Prisma.Sql).strings).join(' '),
    );
    expect(locks[0]).toMatch(/workshops[\s\S]*FOR NO KEY UPDATE/i);
    expect(locks[1]).toMatch(/artworks[\s\S]*ORDER BY[\s\S]*FOR UPDATE/i);
    expect(tx.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      tx.artwork.updateMany.mock.invocationCallOrder[0],
    );
  });

  it('sorts artwork IDs before locking, pricing and decrementing multiple items', async () => {
    const { service, tx } = setup([{ id: artworkId }, { id: secondArtworkId }]);
    await service.create(
      buyerId,
      payload({
        items: [
          { artworkId: secondArtworkId, quantity: 1 },
          { artworkId, quantity: 1 },
        ],
      }),
      key,
    );
    expect(tx.artwork.findMany.mock.calls[0][0].where.id.in).toEqual([
      artworkId,
      secondArtworkId,
    ]);
    expect(
      tx.artwork.updateMany.mock.calls.map(([args]) => args.where.id),
    ).toEqual([artworkId, secondArtworkId]);
  });

  it('keeps all stock and item writes inside one transaction if a later DB write fails', async () => {
    const { service, tx, artworks, items, prisma } = setup([
      { id: artworkId },
      { id: secondArtworkId },
    ]);
    const dbError = new Error('injected item write failure');
    tx.orderItem.create
      .mockImplementationOnce(
        ({ data }: { data: Omit<TestOrderItem, 'id'> }) => {
          const item = { id: 'first-item', ...data };
          items.push(item);
          return item;
        },
      )
      .mockRejectedValueOnce(dbError);
    await expect(
      service.create(
        buyerId,
        payload({
          items: [
            { artworkId, quantity: 2 },
            { artworkId: secondArtworkId, quantity: 2 },
          ],
        }),
        key,
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(tx.artwork.updateMany).toHaveBeenCalledTimes(2);
    expect(artworks.map(({ stockQuantity }) => stockQuantity)).toEqual([5, 5]);
    expect(items).toHaveLength(0);
    expect(tx.order.update).not.toHaveBeenCalled();
  });
});

describe('Checkout eligibility and input trust', () => {
  it.each([
    undefined,
    '',
    'with space',
    ' leading',
    'trailing ',
    'a'.repeat(129),
    'key/invalid',
    'đơn-hàng',
    'key\n',
    'key\r',
    'key\r\n',
  ])(
    'rejects invalid idempotency key %j before DB reads',
    async (idempotencyKey) => {
      const { service, prisma } = setup();
      await expect(
        service.create(buyerId, payload(), idempotencyKey),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.order.findUnique).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it.each([
    { totalAmount: 1 },
    { buyerId: 'spoofed-buyer' },
    { items: [{ artworkId, quantity: 1, unitPrice: 0.01 }] },
    { items: [{ artworkId, quantity: 0 }] },
    {
      items: [
        { artworkId, quantity: 1 },
        { artworkId: artworkId.toUpperCase(), quantity: 1 },
      ],
    },
  ])(
    'validates internal calls as well as HTTP payloads %j',
    async (overrides) => {
      const { service, prisma } = setup();
      await expect(
        service.create(
          buyerId,
          { ...payload(), ...overrides } as CreateOrderDto,
          key,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it.each([
    { saleEnabled: false },
    { status: ArtworkStatus.DRAFT },
    { stockQuantity: 1 },
    { displayPrice: null },
    { displayPrice: new Prisma.Decimal(0) },
  ])('rejects no-longer-buyable DB artwork %j with 409', async (row) => {
    const { service, tx, artworks } = setup([row]);
    const initialStock = artworks[0].stockQuantity;
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(artworks[0].stockQuantity).toBe(initialStock);
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('rejects checkout when the locked workshop is no longer approved', async () => {
    const { service, tx } = setup();
    tx.$queryRaw.mockResolvedValueOnce([
      { id: workshopId, approvalStatus: WorkshopApproval.REJECTED },
    ]);
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.artwork.updateMany).not.toHaveBeenCalled();
  });

  it('returns 404 for an artwork removed before checkout', async () => {
    const { service, tx } = setup();
    tx.artwork.findMany.mockResolvedValueOnce([]);
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('rejects items from different workshops before touching stock', async () => {
    const { service, tx } = setup([
      { id: artworkId },
      { id: secondArtworkId, workshopId: buyerId },
    ]);
    await expect(
      service.create(
        buyerId,
        payload({
          items: [
            { artworkId, quantity: 1 },
            { artworkId: secondArtworkId, quantity: 1 },
          ],
        }),
        key,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.artwork.updateMany).not.toHaveBeenCalled();
  });

  it('does not trust routing data read before the artwork locks', async () => {
    const { service, tx } = setup();
    tx.artwork.findMany
      .mockResolvedValueOnce([{ id: artworkId, workshopId }])
      .mockResolvedValueOnce([
        {
          id: artworkId,
          workshopId,
          status: ArtworkStatus.ARCHIVED,
          saleEnabled: false,
          displayPrice: new Prisma.Decimal(250000),
          stockQuantity: 5,
        },
      ]);
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.artwork.updateMany).not.toHaveBeenCalled();
  });

  it('rejects conditional stock decrement conflicts without committing partial items', async () => {
    const { service, tx } = setup();
    tx.artwork.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.orderItem.create).not.toHaveBeenCalled();
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it.each([
    ['999999.99', 1, '30000.00', '1029999.99'],
    ['1000000.00', 1, '0.00', '1000000.00'],
    ['250000.00', 4, '0.00', '1000000.00'],
  ])(
    'charges shipping by the artwork subtotal: %s x %i',
    async (price, quantity, fee, total) => {
      const { service, tx } = setup([
        { displayPrice: new Prisma.Decimal(price) },
      ]);
      const { order } = await service.create(
        buyerId,
        payload({ items: [{ artworkId, quantity }] }),
        key,
      );
      expect(order).toMatchObject({ shippingFee: fee, totalAmount: total });
      const { data } = tx.order.update.mock.calls[0][0];
      expect(data.shippingFee.toFixed(2)).toBe(fee);
    },
  );

  it('rejects totals outside Decimal(14,2)', async () => {
    const { service, tx, artworks } = setup([
      { displayPrice: new Prisma.Decimal('999999999999.99') },
    ]);
    await expect(
      service.create(
        buyerId,
        payload({ items: [{ artworkId, quantity: 2 }] }),
        key,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(artworks[0].stockQuantity).toBe(5);
    expect(tx.order.update).not.toHaveBeenCalled();
  });
});

describe('Checkout idempotency and retries', () => {
  it('replays a CANCELLED order at its original prices without rechecking stock or sale flags', async () => {
    const { service, prisma } = setup([
      { saleEnabled: false, stockQuantity: 0 },
    ]);
    prisma.order.findUnique.mockResolvedValueOnce(
      storedOrder({ status: OrderStatus.CANCELLED }),
    );
    const { created, order } = await service.create(buyerId, payload(), key);
    expect(created).toBe(false);
    expect(order).toMatchObject({
      id: orderId,
      status: 'CANCELLED',
      totalAmount: '530000.00',
    });
    expect(order).not.toHaveProperty('idempotencyKey');
    expect(order).not.toHaveProperty('requestFingerprint');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('canonicalizes item ordering, UUID case, trimmed delivery fields and blank note', async () => {
    const canonical = payload({
      items: [
        { artworkId, quantity: 1 },
        { artworkId: secondArtworkId, quantity: 2 },
      ],
    });
    const { service, prisma } = setup();
    prisma.order.findUnique.mockResolvedValueOnce(
      storedOrder({ requestFingerprint: fingerprint(canonical) }),
    );
    const messy = payload({
      receiverName: '  Nguyễn Văn A  ',
      receiverPhone: ' 0900000000 ',
      deliveryAddress: ' Hà Nội ',
      note: '   ',
      items: [
        { artworkId: secondArtworkId.toUpperCase(), quantity: 2 },
        { artworkId: artworkId.toUpperCase(), quantity: 1 },
      ],
    });
    await expect(service.create(buyerId, messy, key)).resolves.toMatchObject({
      created: false,
      order: { id: orderId },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('still validates a replay payload before reading the saved order', async () => {
    const { service, prisma } = setup();
    prisma.order.findUnique.mockResolvedValueOnce(storedOrder());
    await expect(
      service.create(
        buyerId,
        { ...payload(), totalAmount: 1 } as CreateOrderDto,
        key,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    { deliveryAddress: 'Địa chỉ khác' },
    { paymentMethod: PaymentMethod.BANK_TRANSFER },
    { items: [{ artworkId, quantity: 3 }] },
  ])(
    'rejects a reused key with different canonical payload %j',
    async (change) => {
      const { service, prisma } = setup();
      prisma.order.findUnique.mockResolvedValueOnce(storedOrder());
      await expect(
        service.create(buyerId, payload(change), key),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('scopes the unique lookup to the authenticated buyer', async () => {
    const { service, prisma } = setup();
    await service.create(buyerId, payload(), key);
    expect(prisma.order.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { buyerId_idempotencyKey: { buyerId, idempotencyKey: key } },
      }),
    );
  });

  it('reads a concurrent winner outside the failed transaction after idempotency uniqueness conflict', async () => {
    const { service, prisma } = setup();
    const error = new Prisma.PrismaClientKnownRequestError(
      'unique idempotency',
      {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['buyer_id', 'idempotency_key'] },
      },
    );
    prisma.$transaction.mockRejectedValueOnce(error);
    prisma.order.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(storedOrder());
    await expect(
      service.create(buyerId, payload(), key),
    ).resolves.toMatchObject({ created: false, order: { id: orderId } });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(prisma.order.findUnique).toHaveBeenCalledTimes(2);
  });

  it('returns 409 if a concurrent winner used the key for another payload', async () => {
    const { service, prisma, tx } = setup();
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique idempotency', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['buyerId', 'idempotencyKey'] },
      }),
    );
    prisma.order.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(
      storedOrder({
        requestFingerprint: fingerprint(
          payload({ deliveryAddress: 'Địa chỉ khác' }),
        ),
      }),
    );
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(tx.artwork.updateMany).not.toHaveBeenCalled();
  });

  it('recognizes an adapter-wrapped PostgreSQL idempotency constraint', async () => {
    const { service, prisma } = setup();
    prisma.$transaction.mockRejectedValueOnce({
      code: 'P2010',
      meta: {
        driverAdapterError: {
          cause: {
            originalCode: '23505',
            constraint: { index: 'orders_buyer_id_idempotency_key_key' },
          },
        },
      },
    });
    prisma.order.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(storedOrder());
    await expect(
      service.create(buyerId, payload(), key),
    ).resolves.toMatchObject({ created: false, order: { id: orderId } });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });

  it('retries an order-code collision with a fresh code without replaying the unrelated unique failure', async () => {
    const { service, prisma } = setup();
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique order code', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['order_code'] },
      }),
    );
    await expect(
      service.create(buyerId, payload(), key),
    ).resolves.toMatchObject({ created: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(prisma.order.findUnique).toHaveBeenCalledOnce();
  });

  it('does not treat an unrelated unique violation as checkout replay or a retryable conflict', async () => {
    const { service, prisma } = setup();
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unrelated unique target', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['order_id', 'artwork_id'] },
      }),
    );
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(prisma.order.findUnique).toHaveBeenCalledOnce();
  });

  it('does not retry a business conflict', async () => {
    const { service, prisma } = setup([{ stockQuantity: 0 }]);
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });

  it('retries the whole transaction for a technical serialization conflict', async () => {
    const { service, prisma, tx } = setup();
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('serialization', {
        code: 'P2034',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.create(buyerId, payload(), key),
    ).resolves.toMatchObject({ created: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(tx.order.create).toHaveBeenCalledOnce();
  });

  it.each(['40001', '40P01'])(
    'retries a nested PostgreSQL technical conflict %s',
    async (originalCode) => {
      const { service, prisma } = setup();
      prisma.$transaction.mockRejectedValueOnce({
        code: 'P2010',
        meta: { driverAdapterError: { cause: { originalCode } } },
      });
      await expect(
        service.create(buyerId, payload(), key),
      ).resolves.toMatchObject({ created: true });
      expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    },
  );

  it('returns 503 after three failed technical attempts', async () => {
    const { service, prisma } = setup();
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('serialization', {
        code: 'P2034',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.create(buyerId, payload(), key),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
  });

  it('does not turn an unrelated database failure into a successful replay', async () => {
    const { service, prisma } = setup();
    const dbError = new Error('connection failure');
    prisma.$transaction.mockRejectedValueOnce(dbError);
    const error = await service
      .create(buyerId, payload(), key)
      .catch((error: unknown) => error);
    expect(error).toBeInstanceOf(InternalServerErrorException);
    expect(JSON.stringify(error)).not.toContain(dbError.message);
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(prisma.order.findUnique).toHaveBeenCalledOnce();
  });
});
