import { Module } from '@nestjs/common';
import {
  AdminWorkshopsController,
  WorkshopsController,
} from './workshops.controller.js';
import { WorkshopsService } from './workshops.service.js';

@Module({
  controllers: [WorkshopsController, AdminWorkshopsController],
  providers: [WorkshopsService],
  exports: [WorkshopsService],
})
export class WorkshopsModule {}
