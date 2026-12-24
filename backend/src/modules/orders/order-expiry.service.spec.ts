import { vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { OrdersService } from './orders.service.js';
import { OrderExpiryService } from './order-expiry.service.js';
import { PaymentReceipts } from './payment-receipts.js';

it('scans at startup and every minute, skips overlapping scans and stops on shutdown', async () => {
  vi.useFakeTimers();
  const findMany = vi.fn().mockResolvedValue([{ id: 'due' }]);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const expirePending = vi.fn().mockReturnValueOnce(pending);
  const receipts = new PaymentReceipts();
  const reconcile = vi
    .spyOn(receipts, 'reconcile')
    .mockResolvedValue(undefined);
  const worker = new OrderExpiryService(
    { order: { findMany } } as unknown as PrismaService,
    { expirePending } as unknown as OrdersService,
    receipts,
  );
  try {
    worker.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(expirePending).toHaveBeenCalledTimes(1);
    release();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(expirePending).toHaveBeenCalledTimes(2);
    await worker.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(reconcile).toHaveBeenCalledTimes(2);
  } finally {
    release();
    vi.useRealTimers();
  }
});
