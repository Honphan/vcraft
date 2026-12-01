import { Global, Module } from '@nestjs/common';
import { ImageProcessingService } from './image-processing.service.js';
import { LocalStorageProvider } from './local-storage.provider.js';
import { STORAGE_PROVIDER } from './storage.provider.js';

@Global()
@Module({
  providers: [
    // Đổi sang CloudinaryStorageProvider ở đây khi cần
    { provide: STORAGE_PROVIDER, useClass: LocalStorageProvider },
    ImageProcessingService,
  ],
  exports: [STORAGE_PROVIDER, ImageProcessingService],
})
export class StorageModule {}
