import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { OrderExpiryService } from './order-expiry.service.js';
import { PaymentReceipts } from './payment-receipts.js';

@Module({
  controllers: [OrdersController],
  providers: [
    OrdersService,
    OrderExpiryService,
    { provide: PaymentReceipts, useFactory: () => new PaymentReceipts() },
  ],
})
export class OrdersModule {}
