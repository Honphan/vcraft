import { Module } from '@nestjs/common';
import { WorkshopsModule } from '../workshops/workshops.module.js';
import {
  ArtworksController,
  AdminArtworksController,
} from './artworks.controller.js';
import { ArtworksService } from './artworks.service.js';

@Module({
  imports: [WorkshopsModule],
  controllers: [ArtworksController, AdminArtworksController],
  providers: [ArtworksService],
  exports: [ArtworksService],
})
export class ArtworksModule {}
