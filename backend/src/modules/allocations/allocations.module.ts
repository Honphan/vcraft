import { Module } from '@nestjs/common';
import { RfqsModule } from '../rfqs/rfqs.module.js';
import { WorkshopsModule } from '../workshops/workshops.module.js';
import { AllocationsController } from './allocations.controller.js';
import { AllocationsService } from './allocations.service.js';

@Module({
  imports: [RfqsModule, WorkshopsModule],
  controllers: [AllocationsController],
  providers: [AllocationsService],
})
export class AllocationsModule {}
