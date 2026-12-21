import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isUUID } from 'class-validator';
import type { PrismaService } from '../../prisma/prisma.service.js';

type Receipt = {
  orderId: string;
  actorId: string;
  method: string;
  amount: string;
  reference: string | null;
  paidAt: Date;
};

export class PaymentReceipts {
  private readonly logger = new Logger(PaymentReceipts.name);
  constructor(private readonly directory = resolve('payment-receipts')) {}

  // Chỉ ghi khi đang giữ khóa đơn. Tệp pending chưa phải biên nhận đã thu.
  async prepare(receipt: Receipt) {
    const correlationId = randomUUID();
    const temp = join(this.directory, correlationId + '.tmp');
    const pending = join(this.directory, 'pending');
    await mkdir(pending, { recursive: true, mode: 0o700 });
    try {
      await writeFile(temp, JSON.stringify({ ...receipt, correlationId }), {
        flag: 'wx',
        mode: 0o600,
        flush: true,
      });
      await rename(temp, join(pending, receipt.orderId));
    } finally {
      await rm(temp, { force: true });
    }
  }

  async finalize(id: string, paidAt: Date) {
    const file = join(this.directory, 'pending', id);
    try {
      const record = JSON.parse(await readFile(file, 'utf8'));
      if (record.orderId !== id || record.paidAt !== paidAt.toISOString())
        throw new Error('Receipt mismatch');
      await rename(file, join(this.directory, id + '.json'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
        this.logger.error(`Chờ đối soát biên nhận đơn ${id}`);
    }
  }

  // Phục hồi khi tiến trình dừng giữa commit PostgreSQL và đổi tên tệp.
  async reconcile(prisma: PrismaService) {
    try {
      for (const id of await readdir(join(this.directory, 'pending'))) {
        if (!isUUID(id)) continue;
        const order = await prisma.order.findUnique({
          where: { id },
          select: { paidAt: true, paymentStatus: true },
        });
        if (order?.paymentStatus === 'PAID' && order.paidAt)
          await this.finalize(id, order.paidAt);
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
        this.logger.error('Không thể đối soát biên nhận');
    }
  }
}
