import { Module } from '@nestjs/common';
import { ArtworksModule } from '../artworks/artworks.module.js';
import { WorkshopsModule } from '../workshops/workshops.module.js';
import {
  ProductionBatchesController,
  TraceController,
  TraceImagesController,
} from './production-batches.controller.js';
import { ProductionBatchesService } from './production-batches.service.js';
import { QrService } from './qr.service.js';

@Module({
  imports: [WorkshopsModule, ArtworksModule],
  controllers: [
    ProductionBatchesController,
    TraceController,
    TraceImagesController,
  ],
  providers: [ProductionBatchesService, QrService],
})
export class ProductionBatchesModule {}
