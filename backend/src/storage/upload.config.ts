import type { MulterModuleOptions } from '@nestjs/platform-express';
import multer from 'multer';

export const MAX_IMAGES_PER_REQUEST = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const imageUploadOptions: MulterModuleOptions = {
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: MAX_IMAGES_PER_REQUEST,
    fields: 0,
  },
};
