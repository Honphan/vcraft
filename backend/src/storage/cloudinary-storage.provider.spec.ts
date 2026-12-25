import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import type { ConfigService } from '@nestjs/config';
import { validateEnv } from '../config/env.validation.js';
import {
  CloudinaryStorageProvider,
  toCloudinaryPublicId,
  type CloudinaryClientLike,
} from './cloudinary-storage.provider.js';

function fakeConfig(overrides: Record<string, string> = {}): ConfigService {
  const map: Record<string, string> = {
    'storage.cloudinary.cloudName': 'demo-cloud',
    'storage.cloudinary.apiKey': 'demo-key',
    'storage.cloudinary.apiSecret': 'demo-secret',
    'storage.cloudinary.folder': 'vcraft',
    ...overrides,
  };
  return {
    get: (key: string) => map[key],
  } as unknown as ConfigService;
}

describe('toCloudinaryPublicId', () => {
  it('loại bỏ đuôi file và gắn folder gốc', () => {
    expect(toCloudinaryPublicId('artworks/123/abc-large.webp', 'vcraft')).toBe(
      'vcraft/artworks/123/abc-large',
    );
    expect(toCloudinaryPublicId('vcraft/artworks/123/abc.webp', 'vcraft')).toBe(
      'vcraft/artworks/123/abc',
    );
    expect(toCloudinaryPublicId('workshops/w1/hero.png', '')).toBe(
      'workshops/w1/hero',
    );
  });

  it('chặn path traversal và key rỗng', () => {
    expect(() => toCloudinaryPublicId('../secret.webp', 'vcraft')).toThrow();
    expect(() => toCloudinaryPublicId('/abs/file.webp', 'vcraft')).toThrow();
    expect(() => toCloudinaryPublicId('', 'vcraft')).toThrow();
  });
});

describe('CloudinaryStorageProvider', () => {
  let directory: string;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'cleanup-test-'));
  });
  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });
  it('upload buffer qua stream và trả về secure_url', async () => {
    const configSpy = vi.fn();
    const destroySpy = vi.fn().mockResolvedValue({ result: 'ok' });
    let capturedPublicId = '';
    const chunks: Buffer[] = [];

    const mockClient: CloudinaryClientLike = {
      config: configSpy,
      uploader: {
        upload_stream: (options, callback) => {
          capturedPublicId = options.public_id ?? '';
          const stream = new PassThrough();
          stream.on('data', (chunk: Buffer) => chunks.push(chunk));
          stream.on('finish', () => {
            callback(null, {
              public_id: capturedPublicId,
              secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/${capturedPublicId}.webp`,
            });
          });
          return stream;
        },
        destroy: destroySpy,
      },
      url: (publicId) =>
        `https://res.cloudinary.com/demo-cloud/image/upload/${publicId}.webp`,
    };

    const provider = new CloudinaryStorageProvider(
      fakeConfig(),
      mockClient,
      directory,
    );
    expect(configSpy).toHaveBeenCalledWith({
      cloud_name: 'demo-cloud',
      api_key: 'demo-key',
      api_secret: 'demo-secret',
      secure: true,
    });

    const stored = await provider.put(
      'artworks/1/img-thumb.webp',
      Buffer.from('webp-bytes'),
      'image/webp',
    );
    expect(capturedPublicId).toBe('vcraft/artworks/1/img-thumb');
    expect(Buffer.concat(chunks).toString()).toBe('webp-bytes');
    expect(stored).toEqual({
      key: 'artworks/1/img-thumb.webp',
      publicId: capturedPublicId,
      url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/vcraft/artworks/1/img-thumb.webp',
    });

    expect(provider.publicUrl('artworks/1/img-thumb.webp')).toBe(
      'https://res.cloudinary.com/demo-cloud/image/upload/vcraft/artworks/1/img-thumb.webp',
    );

    await provider.delete('artworks/1/img-thumb.webp');
    expect(destroySpy).toHaveBeenCalledWith('vcraft/artworks/1/img-thumb', {
      resource_type: 'image',
      invalidate: true,
    });
  });

  it.each([
    ['put', 'artworks/1/img-large.webp', 'vcraft/artworks/1', undefined],
    ['putPrivate', 'steps/2/img.webp', 'vcraft/steps/2', 'authenticated'],
  ] as const)(
    '%s đặt ảnh vào đúng thư mục trên Cloudinary',
    async (method, key, assetFolder, type) => {
      const upload = vi.fn<CloudinaryClientLike['uploader']['upload_stream']>(
        (options, callback) => {
          const stream = new PassThrough();
          stream.resume();
          stream.on('finish', () =>
            callback(null, { public_id: options.public_id ?? '' }),
          );
          return stream;
        },
      );
      const provider = new CloudinaryStorageProvider(
        fakeConfig(),
        {
          config: vi.fn(),
          uploader: { upload_stream: upload, destroy: vi.fn() },
          url: vi.fn().mockReturnValue(''),
        },
        directory,
      );

      await provider[method](key, Buffer.from('webp-bytes'), 'image/webp');

      const options = upload.mock.calls[0][0];
      expect(options.asset_folder).toBe(assetFolder);
      expect(options.public_id).toBe('vcraft/' + key.replace('.webp', ''));
      expect(options.type).toBe(type);
    },
  );

  it('không ném lỗi khi xóa ảnh Cloudinary thất bại', async () => {
    const mockClient: CloudinaryClientLike = {
      config: vi.fn(),
      uploader: {
        upload_stream:
          vi.fn() as unknown as CloudinaryClientLike['uploader']['upload_stream'],
        destroy: vi.fn().mockRejectedValue(new Error('network error')),
      },
      url: vi.fn().mockReturnValue(''),
    };

    const provider = new CloudinaryStorageProvider(
      fakeConfig(),
      mockClient,
      directory,
    );
    await expect(
      provider.delete('artworks/1/img-thumb.webp'),
    ).resolves.toBeUndefined();
    expect(await readdir(directory)).toHaveLength(1);
  });

  it('thử lại đúng loại ảnh khi khởi động lại, kể cả khi Cloudinary trả not found', async () => {
    const destroy = vi
      .fn()
      .mockResolvedValueOnce({ result: 'error' })
      .mockResolvedValueOnce({ result: 'not found' });
    const client = {
      config: vi.fn(),
      uploader: { destroy },
      url: vi.fn(),
    } as unknown as CloudinaryClientLike;
    await new CloudinaryStorageProvider(fakeConfig(), client, directory).delete(
      'steps/example.webp',
      true,
    );
    expect(await readdir(directory)).toHaveLength(1);
    const next = new CloudinaryStorageProvider(fakeConfig(), client, directory);
    await next.onModuleInit();
    await next.onModuleDestroy();
    expect(await readdir(directory)).toHaveLength(0);
    expect(destroy).toHaveBeenCalledTimes(2);
    expect(destroy).toHaveBeenLastCalledWith('vcraft/steps/example', {
      type: 'authenticated',
      resource_type: 'image',
      invalidate: true,
    });
  });

  it('báo lỗi khi thiếu cấu hình Cloudinary', () => {
    expect(
      () =>
        new CloudinaryStorageProvider(
          fakeConfig({ 'storage.cloudinary.apiSecret': '' }),
        ),
    ).toThrow(/CLOUDINARY_API_SECRET/);
  });
});

describe('validateEnv (storage)', () => {
  const baseEnv = {
    DATABASE_URL:
      'postgresql://vcraft:vcraft@localhost:5432/vcraft?schema=public',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
  };

  it('cho phép mặc định local không cần Cloudinary', () => {
    expect(() => validateEnv(baseEnv)).not.toThrow();
  });

  it('chấp nhận STORAGE_DRIVER rỗng trong Docker Compose', () => {
    expect(() => validateEnv({ ...baseEnv, STORAGE_DRIVER: '' })).not.toThrow();
  });

  it('báo lỗi khi STORAGE_DRIVER=cloudinary nhưng thiếu credentials', () => {
    expect(() =>
      validateEnv({ ...baseEnv, STORAGE_DRIVER: 'cloudinary' }),
    ).toThrow(/CLOUDINARY_CLOUD_NAME/);
  });

  it('chấp nhận STORAGE_DRIVER=cloudinary khi đủ biến môi trường', () => {
    expect(() =>
      validateEnv({
        ...baseEnv,
        STORAGE_DRIVER: 'cloudinary',
        CLOUDINARY_CLOUD_NAME: 'cloud',
        CLOUDINARY_API_KEY: 'key',
        CLOUDINARY_API_SECRET: 'secret',
      }),
    ).not.toThrow();
  });
});
