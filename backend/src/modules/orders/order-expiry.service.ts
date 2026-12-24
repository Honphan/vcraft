import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OrdersService } from './orders.service.js';
import { PaymentReceipts } from './payment-receipts.js';

@Injectable()
export class OrderExpiryService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(OrderExpiryService.name);
  private timer?: NodeJS.Timeout;
  private active?: Promise<void>;
  private stopping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly receipts: PaymentReceipts = new PaymentReceipts(),
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.run(), 60_000);
    this.timer.unref();
    void this.run();
  }

  async onModuleDestroy() {
    this.stopping = true;
    clearInterval(this.timer);
    await this.active;
  }

  run() {
    return (this.active ??= this.scan()
      .catch(() => this.logger.error('Không thể quét đơn hết hạn'))
      .then(() => this.receipts.reconcile(this.prisma))
      .finally(() => {
        this.active = undefined;
      }));
  }

  private async scan() {
    const cutoff = new Date();
    let after: string | undefined;
    while (!this.stopping) {
      const batch = await this.prisma.order.findMany({
        where: {
          status: 'PENDING',
          paymentStatus: 'UNPAID',
          expiresAt: { lte: cutoff },
          ...(after && { id: { gt: after } }),
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: 100,
      });
      for (const { id } of batch) {
        if (this.stopping) return;
        try {
          await this.orders.expirePending(id);
        } catch {
          this.logger.error(
            `Không thể tự hủy đơn ${id}, sẽ thử lại ở lần quét sau`,
          );
        }
      }
      if (batch.length < 100) return;
      after = batch[batch.length - 1].id;
    }
  }
}
