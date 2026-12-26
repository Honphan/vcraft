import { ConflictException } from '@nestjs/common';
import { vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../../generated/prisma/enums.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PaymentReceipts } from './payment-receipts.js';
import { OrdersService } from './orders.service.js';

const ownerId = '7058a6fc-d227-4d82-86de-160c7d5d5b0f';
const orderId = 'd3376bb8-2607-447d-8693-b42e51fa2cf8';
const paymentDeadline = new Date('2026-12-19T00:00:00.000Z');

function setup(overrides: Record<string, unknown> = {}) {
  let currentOrder: Record<string, unknown> = {
    id: orderId,
    orderCode: 'VC-TEST-001',
    buyerId: 'buyer',
    workshopId: 'workshop',
    workshop: {
      name: 'Xưởng Mẫu',
      slug: 'xuong-mau',
      contactPhone: '0912345678',
      bankBin: '970436',
      bankAccountNumber: '001234',
      bankAccountHolder: 'TEST ONLY',
    },
    receiverName: 'Nguyễn Văn A',
    receiverPhone: '0900000000',
    deliveryAddress: 'Hà Nội',
    note: null,
    shippingFee: new Prisma.Decimal('30000.00'),
    totalAmount: new Prisma.Decimal('530000.00'),
    status: OrderStatus.PENDING,
    paymentMethod: PaymentMethod.BANK_TRANSFER,
    paymentStatus: PaymentStatus.UNPAID,
    paymentReference: null,
    expiresAt: paymentDeadline,
    confirmedAt: null,
    paidAt: null,
    cancelledAt: null,
    cancelReason: null,
    createdAt: new Date('2026-12-18T00:00:00.000Z'),
    updatedAt: new Date('2026-12-18T00:00:00.000Z'),
    refunds: [],
    items: [],
    ...overrides,
  };
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: orderId }]),
    order: {
      findFirst: vi.fn().mockResolvedValue(null),
      findUniqueOrThrow: vi.fn(async () => currentOrder),
      updateMany: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        currentOrder = { ...currentOrder, ...data };
        return { count: 1 };
      }),
    },
  };
  const prisma = {
    $transaction: vi.fn(
      async (operation: (client: typeof tx) => Promise<unknown>) =>
        operation(tx),
    ),
  };
  const receipts = {
    prepare: vi.fn().mockResolvedValue(undefined),
    finalize: vi.fn().mockResolvedValue(undefined),
  };
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    receipts as unknown as PaymentReceipts,
  );
  return { service, tx, receipts };
}

afterEach(() => {
  vi.useRealTimers();
});

it('confirms the order and the payment in one step when the workshop received the transfer', async () => {
  const paidAt = new Date('2026-12-18T20:00:00.000Z');
  vi.useFakeTimers();
  vi.setSystemTime(paidAt);
  const { service, tx } = setup();

  await expect(
    service.confirmPayment(ownerId, orderId, {
      receivedAmount: '530000.00',
      reference: 'bank-ref-1',
    }),
  ).resolves.toMatchObject({
    status: OrderStatus.CONFIRMED,
    paymentStatus: PaymentStatus.PAID,
    confirmedAt: paidAt,
    paidAt,
    bankTransfer: null,
  });
  expect(tx.order.updateMany).toHaveBeenCalledWith({
    where: {
      id: orderId,
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
    },
    data: {
      status: OrderStatus.CONFIRMED,
      confirmedAt: paidAt,
      paymentStatus: PaymentStatus.PAID,
      paidAt,
      paymentReference: 'bank-ref-1',
    },
  });
});

it('does not let the workshop confirm a transfer order without recording the money', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-18T20:00:00.000Z'));
  const { service, tx } = setup();
  await expect(
    service.advance(ownerId, orderId, 'confirm'),
  ).rejects.toBeInstanceOf(ConflictException);
  expect(tx.order.updateMany).not.toHaveBeenCalled();
});

it('still records money for orders the workshop confirmed before paying became immediate', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(paymentDeadline.getTime() + 47 * 60 * 60 * 1000));
  const { service, receipts, tx } = setup({
    status: OrderStatus.CONFIRMED,
  });

  await expect(
    service.confirmPayment(ownerId, orderId, {
      receivedAmount: '530000.00',
      reference: 'bank-ref-1',
    }),
  ).resolves.toMatchObject({ paymentStatus: PaymentStatus.PAID });

  expect(receipts.prepare).toHaveBeenCalledOnce();
  expect(tx.order.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        id: orderId,
        status: OrderStatus.CONFIRMED,
        paymentStatus: PaymentStatus.UNPAID,
      },
      data: expect.objectContaining({
        paymentStatus: PaymentStatus.PAID,
        paymentReference: 'bank-ref-1',
      }),
    }),
  );
});

it('rejects payment confirmation at or after the end of the grace period', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(paymentDeadline.getTime() + 48 * 60 * 60 * 1000));
  const { service, receipts, tx } = setup({
    status: OrderStatus.CONFIRMED,
  });

  await expect(
    service.confirmPayment(ownerId, orderId, {
      receivedAmount: '530000.00',
      reference: 'bank-ref-1',
    }),
  ).rejects.toBeInstanceOf(ConflictException);

  expect(receipts.prepare).not.toHaveBeenCalled();
  expect(tx.order.updateMany).not.toHaveBeenCalled();
});
