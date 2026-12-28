import {
  BadRequestException,
  StreamableFile,
  Inject,
  Injectable,
  PayloadTooLargeException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { STORAGE_PROVIDER, type StorageProvider } from './storage.provider.js';
import { MAX_IMAGE_BYTES } from './upload.config.js';

export const IMAGE_VARIANTS = { thumb: 320, medium: 800, large: 2000 } as const;
type ImageVariant = keyof typeof IMAGE_VARIANTS;
export interface ProcessedImage {
  key: string;
  url: string;
  variants: Record<ImageVariant, string>;
}

// libpng có thể chỉ báo frame đầu của APNG. acTL luôn đứng trước IDAT.
function isAnimatedPng(data: Buffer) {
  for (let offset = 8; offset + 12 <= data.length;) {
    const type = data.toString('latin1', offset + 4, offset + 8);
    if (type === 'acTL') return true;
    if (type === 'IDAT') return false;
    offset += 12 + data.readUInt32BE(offset);
  }
  return false;
}

function invalidImage() {
  return new UnprocessableEntityException('Không giải mã được ảnh');
}

@Injectable()
export class ImageProcessingService {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    private readonly config: ConfigService = new ConfigService(),
  ) {}

  async validateImage(
    file: Express.Multer.File,
    options?: { minDimension?: number },
  ) {
    const minDimension = options?.minDimension ?? 400;
    if (!file?.buffer?.length) throw new BadRequestException('Thiếu ảnh');
    const maxMb = this.config.get<number>('upload.maxMb') ?? 10;
    if (
      Math.max(file.size ?? 0, file.buffer.length) >
      Math.min(MAX_IMAGE_BYTES, maxMb * 1024 * 1024)
    )
      throw new PayloadTooLargeException(`Ảnh vượt quá ${maxMb} MB`);

    const image = sharp(file.buffer, {
      limitInputPixels: 20_000_000,
      failOn: 'error',
    });
    const { format, width, height, pages } = await image
      .metadata()
      .catch(() => {
        throw invalidImage();
      });
    if (
      !['jpeg', 'png', 'webp'].includes(format) ||
      file.mimetype !== 'image/' + format
    )
      throw new UnsupportedMediaTypeException(
        'Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP đúng định dạng',
      );
    if (
      !width ||
      !height ||
      Math.min(width, height) < minDimension ||
      Math.max(width, height) > 6000 ||
      width * height > 20_000_000
    )
      throw new BadRequestException('Kích thước ảnh không hợp lệ');
    if ((pages ?? 1) > 1 || (format === 'png' && isAnimatedPng(file.buffer)))
      throw new BadRequestException('Không hỗ trợ ảnh động');

    return image
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer()
      .catch(() => {
        throw invalidImage();
      });
  }

  async storeGalleryImage(
    normalized: Buffer,
    folder: string,
  ): Promise<ProcessedImage> {
    const base = `${folder}/${randomUUID()}`;
    const variants = {} as Record<ImageVariant, string>;
    let key = base;
    try {
      for (const variant of Object.keys(IMAGE_VARIANTS) as ImageVariant[]) {
        const buffer =
          variant === 'large'
            ? normalized
            : await sharp(normalized)
                .resize({
                  width: IMAGE_VARIANTS[variant],
                  withoutEnlargement: true,
                })
                .webp({ quality: 80 })
                .toBuffer();
        const stored = await this.storage.put(
          `${base}-${variant}.webp`,
          buffer,
          'image/webp',
        );
        if (variant === 'large') key = stored.publicId ?? base;
        variants[variant] = stored.url;
      }
      return { key, url: variants.large, variants };
    } catch (error) {
      await this.remove(base);
      throw error;
    }
  }

  async storeReference(file: Express.Multer.File, id: string) {
    return this.storePrivate(await this.validateImage(file), `rfqs/${id}`);
  }

  /** Ảnh chụp màn hình / hóa đơn hoàn tiền có thể nhỏ hơn ảnh trưng bày (từ 100px mỗi cạnh). */
  validateRefundImage(file: Express.Multer.File) {
    return this.validateImage(file, { minDimension: 100 });
  }

  async streamPrivate(key: string) {
    if (!this.storage.readPrivate)
      throw new ServiceUnavailableException(
        'Cần Cloudinary để đọc ảnh riêng tư',
      );
    return new StreamableFile(await this.storage.readPrivate(key), {
      type: 'image/webp',
    });
  }

  async storePrivate(buffer: Buffer, folder: string) {
    if (!this.storage.putPrivate)
      throw new ServiceUnavailableException(
        'Cần Cloudinary để lưu ảnh riêng tư',
      );
    const key = `${folder}/${randomUUID()}.webp`;
    try {
      return await this.storage.putPrivate(key, buffer);
    } catch (error) {
      await Promise.allSettled([this.removeReference(key)]);
      throw error;
    }
  }

  removeReference(key: string) {
    return this.storage.delete(key, true);
  }

  async remove(key: string) {
    // Dữ liệu cũ lưu khóa gốc, bản mới lưu public_id của ảnh large.
    const base = key.replace(/-large$/, '');
    await Promise.allSettled(
      Object.keys(IMAGE_VARIANTS).map((variant) =>
        this.storage.delete(`${base}-${variant}.webp`),
      ),
    );
  }
}
