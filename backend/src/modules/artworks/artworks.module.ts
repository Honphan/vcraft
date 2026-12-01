import { Module } from '@nestjs/common';
import { WorkshopsModule } from '../workshops/workshops.module.js';
import { ArtworksController } from './artworks.controller.js';
import { ArtworksService } from './artworks.service.js';

@Module({
  imports: [WorkshopsModule],
  controllers: [ArtworksController],
  providers: [ArtworksService],
  exports: [ArtworksService],
})
export class ArtworksModule {}
