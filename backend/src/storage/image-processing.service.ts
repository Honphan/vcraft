import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { STORAGE_PROVIDER, type StorageProvider } from './storage.provider.js';

/** Các kích thước sinh ra cho mỗi ảnh (chiều rộng tối đa, px). */
export const IMAGE_VARIANTS = {
  thumb: 320,
  medium: 800,
  large: 1600,
} as const;

export type ImageVariant = keyof typeof IMAGE_VARIANTS;

export interface ProcessedImage {
  /** Khóa gốc, lưu vào cột cloudinary_public_id */
  key: string;
  /** URL bản "large" — lưu vào cột url */
  url: string;
  variants: Record<ImageVariant, string>;
}

/**
 * Nhận ảnh từ multer (memoryStorage), resize thành nhiều bản WebP bằng sharp
 * rồi lưu qua StorageProvider.
 * Quy ước tên: `${folder}/${uuid}-${variant}.webp`. Frontend đổi "-large.webp"
 * thành "-thumb.webp" / "-medium.webp" để lấy ảnh nhỏ cho trang danh sách.
 */
@Injectable()
export class ImageProcessingService {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  async processAndStore(
    file: Express.Multer.File,
    folder: string,
  ): Promise<ProcessedImage> {
    const base = `${folder}/${randomUUID()}`;
    const entries = await Promise.all(
      (Object.keys(IMAGE_VARIANTS) as ImageVariant[]).map(async (variant) => {
        const buffer = await sharp(file.buffer)
          .rotate() // xoay theo EXIF
          .resize({ width: IMAGE_VARIANTS[variant], withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
        const stored = await this.storage.put(
          `${base}-${variant}.webp`,
          buffer,
          'image/webp',
        );
        return [variant, stored.url] as const;
      }),
    );
    const variants = Object.fromEntries(entries) as Record<ImageVariant, string>;
    return { key: base, url: variants.large, variants };
  }

  async remove(key: string): Promise<void> {
    await Promise.all(
      (Object.keys(IMAGE_VARIANTS) as ImageVariant[]).map((variant) =>
        this.storage.delete(`${key}-${variant}.webp`),
      ),
    );
  }
}
