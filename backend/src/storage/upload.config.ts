import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { MulterModuleOptions } from '@nestjs/platform-express';
import multer from 'multer';

export const STEP_IMAGE_LIMIT = 6;
export const REFUND_IMAGE_LIMIT = 5;
export const MAX_IMAGES_PER_REQUEST = 10;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const imageFileFilter: MulterModuleOptions['fileFilter'] = (
  _request,
  file,
  callback,
) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
    callback(
      new UnsupportedMediaTypeException('Chỉ nhận ảnh JPEG, PNG hoặc WebP'),
      false,
    );
    return;
  }
  callback(null, true);
};

export const imageUploadOptions: MulterModuleOptions = {
  storage: multer.memoryStorage(),
  // Loại sớm MIME không hỗ trợ. Sharp vẫn kiểm tra nội dung và giải mã toàn bộ ảnh.
  fileFilter: imageFileFilter,
  get limits() {
    const maxMb = Number(process.env.MAX_UPLOAD_MB ?? 10);
    return {
      // Busboy báo limit ngay khi chạm ngưỡng. UI chấp nhận đúng 10 MiB.
      fileSize: Math.min(MAX_IMAGE_BYTES, maxMb * 1024 * 1024) + 1,
      files: MAX_IMAGES_PER_REQUEST,
      fields: 0,
    };
  },
};

/** Upload ảnh minh chứng/biên lai hoàn tiền đi kèm các trường văn bản trong cùng multipart form. */
export const refundUploadOptions: MulterModuleOptions = {
  storage: multer.memoryStorage(),
  fileFilter: imageFileFilter,
  get limits() {
    const maxMb = Number(process.env.MAX_UPLOAD_MB ?? 10);
    return {
      fileSize: Math.min(MAX_IMAGE_BYTES, maxMb * 1024 * 1024) + 1,
      files: REFUND_IMAGE_LIMIT,
      fields: 10,
    };
  },
};
