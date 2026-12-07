import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import type { StorageProvider, StoredFile } from './storage.provider.js';

export interface CloudinaryClientLike {
  config: (options: {
    cloud_name: string;
    api_key: string;
    api_secret: string;
    secure?: boolean;
  }) => unknown;
  uploader: {
    upload_stream: (
      options: {
        public_id?: string;
        resource_type?: 'image' | 'auto' | 'raw' | 'video';
        format?: string;
        overwrite?: boolean;
        invalidate?: boolean;
      },
      callback: (
        error: unknown,
        result?: { public_id: string; secure_url?: string; url?: string },
      ) => void,
    ) => NodeJS.WritableStream;
    destroy: (
      publicId: string,
      options?: { resource_type?: 'image' | 'raw' | 'video'; invalidate?: boolean },
    ) => Promise<{ result?: string }>;
  };
  url: (
    publicId: string,
    options?: {
      secure?: boolean;
      resource_type?: 'image' | 'raw' | 'video';
      format?: string;
    },
  ) => string;
}

/**
 * Chuyển storage key nội bộ (ví dụ: "artworks/id/uuid-large.webp")
 * thành Cloudinary public_id an toàn (không chứa ".." hoặc đuôi mở rộng).
 */
export function toCloudinaryPublicId(key: string, folder = ''): string {
  const normalizedKey = key.replace(/\\/g, '/').trim();
  if (
    !normalizedKey ||
    normalizedKey.startsWith('/') ||
    normalizedKey.split('/').some((seg) => seg === '..' || seg === '.')
  ) {
    throw new Error(`Storage key không hợp lệ: ${key}`);
  }

  const withoutExt = normalizedKey.replace(/\.[a-z0-9]+$/i, '');
  const cleanFolder = folder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!cleanFolder) return withoutExt;
  if (withoutExt === cleanFolder || withoutExt.startsWith(`${cleanFolder}/`)) {
    return withoutExt;
  }
  return `${cleanFolder}/${withoutExt}`;
}

/** Lưu ảnh lên Cloudinary thông qua StorageProvider interface. */
@Injectable()
export class CloudinaryStorageProvider implements StorageProvider {
  private readonly logger = new Logger(CloudinaryStorageProvider.name);
  private readonly folder: string;
  private readonly client: CloudinaryClientLike;

  constructor(
    config: ConfigService,
    client: CloudinaryClientLike = cloudinary as unknown as CloudinaryClientLike,
  ) {
    this.client = client;
    const cloudName = config.get<string>('storage.cloudinary.cloudName') ?? '';
    const apiKey = config.get<string>('storage.cloudinary.apiKey') ?? '';
    const apiSecret = config.get<string>('storage.cloudinary.apiSecret') ?? '';
    this.folder = config.get<string>('storage.cloudinary.folder') ?? 'vcraft';

    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error(
        'Thiếu cấu hình Cloudinary (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)',
      );
    }

    this.client.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }

  async put(key: string, data: Buffer, _contentType: string): Promise<StoredFile> {
    const publicId = toCloudinaryPublicId(key, this.folder);
    const result = await new Promise<{ secure_url?: string; url?: string }>(
      (resolve, reject) => {
        const stream = this.client.uploader.upload_stream(
          {
            public_id: publicId,
            resource_type: 'image',
            format: 'webp',
            overwrite: true,
            invalidate: true,
          },
          (error, uploadResult) => {
            if (error) {
              const message =
                error instanceof Error
                  ? error.message
                  : typeof error === 'string'
                    ? error
                    : JSON.stringify(error);
              reject(error instanceof Error ? error : new Error(message));
              return;
            }
            if (!uploadResult) {
              reject(new Error(`Cloudinary không trả về kết quả cho ${publicId}`));
              return;
            }
            resolve(uploadResult);
          },
        );
        stream.end(data);
      },
    );

    const url = result.secure_url ?? result.url ?? this.publicUrl(key);
    return { key, url };
  }

  async delete(key: string): Promise<void> {
    try {
      const publicId = toCloudinaryPublicId(key, this.folder);
      await this.client.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });
    } catch (err) {
      this.logger.warn(`Không xoá được ảnh Cloudinary ${key}: ${String(err)}`);
    }
  }

  publicUrl(key: string): string {
    const publicId = toCloudinaryPublicId(key, this.folder);
    return this.client.url(publicId, {
      secure: true,
      resource_type: 'image',
      format: 'webp',
    });
  }
}
