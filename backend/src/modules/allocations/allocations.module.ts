import { Module } from '@nestjs/common';
import { RfqsModule } from '../rfqs/rfqs.module.js';
import { AllocationsController } from './allocations.controller.js';
import { AllocationsService } from './allocations.service.js';

@Module({
  imports: [RfqsModule],
  controllers: [AllocationsController],
  providers: [AllocationsService],
})
export class AllocationsModule {}
