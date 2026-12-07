import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CloudinaryStorageProvider } from './cloudinary-storage.provider.js';
import { ImageProcessingService } from './image-processing.service.js';
import { LocalStorageProvider } from './local-storage.provider.js';
import { STORAGE_PROVIDER } from './storage.provider.js';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const driver = config.get<string>('storage.driver') ?? 'local';
        if (driver === 'cloudinary') {
          Logger.log('Sử dụng CloudinaryStorageProvider để lưu ảnh', 'StorageModule');
          return new CloudinaryStorageProvider(config);
        }
        Logger.log('Sử dụng LocalStorageProvider (thư mục uploads/)', 'StorageModule');
        return new LocalStorageProvider(config);
      },
    },
    ImageProcessingService,
  ],
  exports: [STORAGE_PROVIDER, ImageProcessingService],
})
export class StorageModule {}
