import type { MulterModuleOptions } from '@nestjs/platform-express';
import multer from 'multer';

export const STEP_IMAGE_LIMIT = 6;
export const MAX_IMAGES_PER_REQUEST = 10;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const imageUploadOptions: MulterModuleOptions = {
  storage: multer.memoryStorage(),
  limits: {
    // Busboy báo limit ngay khi chạm ngưỡng. UI chấp nhận đúng 10 MiB.
    fileSize: MAX_IMAGE_BYTES + 1,
    files: MAX_IMAGES_PER_REQUEST,
    fields: 0,
  },
};
