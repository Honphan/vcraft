import { Readable } from 'node:stream';
import { CloudinaryCleanup } from './cloudinary-cleanup.js';
import {
  Injectable,
  BadGatewayException,
  NotFoundException,
} from '@nestjs/common';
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
        type?: 'authenticated';
        public_id?: string;
        asset_folder?: string;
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
      options?: {
        type?: 'authenticated';
        resource_type?: 'image' | 'raw' | 'video';
        invalidate?: boolean;
      },
    ) => Promise<{ result?: string }>;
  };
  url: (
    publicId: string,
    options?: {
      secure?: boolean;
      type?: 'authenticated';
      sign_url?: boolean;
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
  private readonly cleanup: CloudinaryCleanup;
  private readonly folder: string;
  private readonly client: CloudinaryClientLike;

  constructor(
    config: ConfigService,
    client: CloudinaryClientLike = cloudinary as unknown as CloudinaryClientLike,
    cleanupDirectory?: string,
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

    this.cleanup = new CloudinaryCleanup(
      cloudName,
      (publicId, authenticated) =>
        this.client.uploader.destroy(publicId, {
          ...(authenticated ? { type: 'authenticated' as const } : {}),
          resource_type: 'image',
          invalidate: true,
        }),
      cleanupDirectory,
    );
    this.client.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }

  onModuleInit() {
    return this.cleanup.onModuleInit();
  }
  onModuleDestroy() {
    return this.cleanup.onModuleDestroy();
  }

  async put(
    key: string,
    data: Buffer,
    _contentType: string,
  ): Promise<StoredFile> {
    const result = await this.upload(key, data, false);
    return {
      key,
      publicId: result.public_id,
      url: result.secure_url ?? this.publicUrl(key),
    };
  }

  async putPrivate(key: string, data: Buffer) {
    const result = await this.upload(key, data, true);
    return { key, publicId: result.public_id };
  }

  private async upload(key: string, data: Buffer, authenticated: boolean) {
    const publicId = toCloudinaryPublicId(key, this.folder);
    const result = await new Promise<{
      public_id: string;
      secure_url?: string;
      url?: string;
    }>((resolve, reject) => {
      const stream = this.client.uploader.upload_stream(
        {
          ...(authenticated ? { type: 'authenticated' as const } : {}),
          public_id: publicId,
          // Ở chế độ Dynamic folders, dấu / trong public_id không tạo thư mục.
          asset_folder: publicId.split('/').slice(0, -1).join('/'),
          resource_type: 'image',
          format: 'webp',
          overwrite: true,
          invalidate: true,
        },
        (error, uploadResult) => {
          if (error || !uploadResult) {
            reject(new BadGatewayException('Cloudinary không nhận được ảnh'));
            return;
          }
          resolve(uploadResult);
        },
      );
      stream.once('error', () =>
        reject(new BadGatewayException('Cloudinary không nhận được ảnh')),
      );
      stream.end(data);
    });

    return result;
  }

  delete(key: string, authenticated = false) {
    return this.cleanup.enqueue(
      toCloudinaryPublicId(key, this.folder),
      authenticated,
    );
  }

  async readPrivate(key: string) {
    const publicId = toCloudinaryPublicId(key, this.folder);
    try {
      const url = this.client.url(publicId, {
        type: 'authenticated',
        sign_url: true,
        secure: true,
        format: 'webp',
        resource_type: 'image',
      });
      const response = await fetch(url, {
        redirect: 'error',
        headers: { Accept: 'image/webp' },
        signal: AbortSignal.timeout(20_000),
      });
      if (
        !response.ok ||
        !response.body ||
        response.headers.get('content-type')?.split(';')[0] !== 'image/webp'
      ) {
        await response.body?.cancel();
        if ([401, 403, 404].includes(response.status))
          throw new NotFoundException('Không tìm thấy ảnh');
        throw new BadGatewayException();
      }
      return Readable.fromWeb(
        response.body as import('node:stream/web').ReadableStream<Uint8Array>,
      );
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new BadGatewayException('Không đọc được ảnh từ Cloudinary');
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
