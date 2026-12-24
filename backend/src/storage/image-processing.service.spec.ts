import sharp from 'sharp';
import { ImageProcessingService } from './image-processing.service.js';
import type { StorageProvider } from './storage.provider.js';

const png = (width = 400, height = 400) =>
  sharp({ create: { width, height, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
const file = (buffer: Buffer, mimetype = 'image/png') =>
  ({ buffer, mimetype, size: buffer.length }) as Express.Multer.File;

describe('ImageProcessingService', () => {
  const service = new ImageProcessingService({} as StorageProvider);
  it('giới hạn cả hai chiều và loại EXIF', async () => {
    const data = await sharp(await png(500, 3000))
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const result = await service.validateImage(file(data, 'image/jpeg'));
    const meta = await sharp(result).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(2000);
    expect(meta.exif).toBeUndefined();
  });

  it('từ chối ảnh giả, sai MIME và ảnh bị cắt sau header', async () => {
    const data = await png();
    await expect(
      service.validateImage(file(Buffer.from('fake'), 'image/jpeg')),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      service.validateImage(file(data, 'image/jpeg')),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      service.validateImage(file(data.subarray(0, 100))),
    ).rejects.toMatchObject({ status: 422 });
    const gif = await sharp(data).gif().toBuffer();
    await expect(
      service.validateImage(file(gif, 'image/gif')),
    ).rejects.toMatchObject({ status: 415 });
  });
  it('từ chối file lớn, ảnh nhỏ, ảnh quá dài và ảnh quá 20 MP', async () => {
    await expect(
      service.validateImage(file(Buffer.alloc(10 * 1024 * 1024 + 1))),
    ).rejects.toMatchObject({ status: 413 });
    for (const data of [await png(399), await png(400, 6001)]) {
      await expect(service.validateImage(file(data))).rejects.toMatchObject({
        status: 400,
      });
    }
    const large = await png(4500, 4500);
    await expect(service.validateImage(file(large))).rejects.toMatchObject({
      status: 422,
    });
  });
  it('từ chối WebP động', async () => {
    const raw = Buffer.alloc(400 * 800 * 3);
    raw.fill(255, 400 * 400 * 3);
    const animated = await sharp(raw, {
      raw: { width: 400, height: 800, channels: 3, pageHeight: 400 },
    })
      .webp()
      .toBuffer();
    await expect(
      service.validateImage(file(animated, 'image/webp')),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('dọn các phiên bản nếu upload lỗi giữa chừng', async () => {
    const storage = {
      put: vi
        .fn()
        .mockResolvedValueOnce({ url: 'thumb' })
        .mockRejectedValueOnce(new Error('offline')),
      delete: vi.fn(),
    };
    const images = new ImageProcessingService(
      storage as unknown as StorageProvider,
    );
    await expect(images.storeGalleryImage(await png(), 'test')).rejects.toThrow(
      'offline',
    );
    expect(storage.delete).toHaveBeenCalledTimes(3);
  });
});
