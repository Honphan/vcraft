import { Module } from '@nestjs/common';
import { RfqsModule } from '../rfqs/rfqs.module.js';
import { WorkshopsModule } from '../workshops/workshops.module.js';
import { BidsController } from './bids.controller.js';
import { BidsService } from './bids.service.js';

@Module({
  imports: [WorkshopsModule, RfqsModule],
  controllers: [BidsController],
  providers: [BidsService],
})
export class BidsModule {}
