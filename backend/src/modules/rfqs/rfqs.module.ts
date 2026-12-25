import { Module } from '@nestjs/common';
import { WorkshopsModule } from '../workshops/workshops.module.js';
import { AdminRfqsController, RfqsController } from './rfqs.controller.js';
import { RfqsService } from './rfqs.service.js';

@Module({
  imports: [WorkshopsModule],
  controllers: [RfqsController, AdminRfqsController],
  providers: [RfqsService],
  exports: [RfqsService],
})
export class RfqsModule {}
