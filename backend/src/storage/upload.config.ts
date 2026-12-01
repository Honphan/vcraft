import { BadRequestException } from '@nestjs/common';
import type { MulterModuleOptions } from '@nestjs/platform-express';
import multer from 'multer';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

/** Số ảnh tối đa trong một request upload. */
export const MAX_IMAGES_PER_REQUEST = 10;

/**
 * Cấu hình multer dùng chung cho mọi endpoint upload ảnh:
 *   @UseInterceptors(FilesInterceptor('images', MAX_IMAGES_PER_REQUEST, imageUploadOptions))
 */
export const imageUploadOptions: MulterModuleOptions = {
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      return cb(
        new BadRequestException('Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP'),
        false,
      );
    }
    cb(null, true);
  },
};
