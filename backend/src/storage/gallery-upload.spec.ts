import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { uploadGallery } from './gallery-upload.js';
import type { ImageProcessingService } from './image-processing.service.js';

function setup() {
  const tx = { $queryRaw: vi.fn().mockResolvedValue([{ id: 'parent' }]) };
  const db = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: 'parent' }]),
    $transaction: vi.fn((callback) => callback(tx)),
  };
  const images = {
    validateImage: vi.fn().mockResolvedValue(Buffer.from('webp')),
    storeGalleryImage: vi
      .fn()
      .mockResolvedValue({ key: 'stored', url: 'image' }),
    remove: vi.fn(),
  };
  const gallery = {
    parent: Prisma.sql`SELECT id FROM artworks`,
    folder: 'artworks/test',
    limit: 10,
    orders: vi.fn().mockResolvedValue([{ sortOrder: 5 }]),
    save: vi.fn().mockResolvedValue('ok'),
  };
  const upload = (count = 1) =>
    uploadGallery(
      db as unknown as PrismaService,
      images as unknown as ImageProcessingService,
      Array.from({ length: count }, () => ({}) as Express.Multer.File),
      gallery,
    );
  return { db, tx, images, gallery, upload };
}

describe('uploadGallery', () => {
  it('kiểm tra quyền trước khi giải mã', async () => {
    const { db, images, upload } = setup();
    db.$queryRaw.mockResolvedValue([]);
    await expect(upload()).rejects.toMatchObject({ status: 404 });
    expect(images.validateImage).not.toHaveBeenCalled();
  });
  it('từ chối cả nhóm nếu ảnh cuối hỏng', async () => {
    const { images, upload } = setup();
    images.validateImage
      .mockResolvedValueOnce(Buffer.alloc(1))
      .mockRejectedValueOnce(new Error('invalid'));
    await expect(upload(2)).rejects.toThrow('invalid');
    expect(images.storeGalleryImage).not.toHaveBeenCalled();
  });
  it('không upload khi đã đủ ảnh', async () => {
    const { gallery, images, upload } = setup();
    gallery.orders.mockResolvedValue(Array(10).fill({ sortOrder: 1 }));
    await expect(upload()).rejects.toMatchObject({ status: 409 });
    expect(images.storeGalleryImage).not.toHaveBeenCalled();
  });
  it('dọn ảnh khi request khác đã chiếm vị trí cuối', async () => {
    const { tx, gallery, images, upload } = setup();
    gallery.orders
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(Array(10).fill({ sortOrder: 1 }));
    await expect(upload()).rejects.toMatchObject({ status: 409 });
    expect(tx.$queryRaw.mock.calls[0][0].sql).toContain('FOR UPDATE');
    expect(gallery.save).not.toHaveBeenCalled();
    expect(images.remove).toHaveBeenCalledWith('stored');
  });
  it('dùng vị trí cao nhất khi có khoảng trống, dọn ảnh nếu transaction lỗi', async () => {
    const { tx, gallery, images, upload } = setup();
    gallery.save.mockRejectedValue(new Error('db error'));
    await expect(upload()).rejects.toThrow('db error');
    expect(gallery.save).toHaveBeenCalledWith(tx, [
      {
        id: expect.any(String),
        cloudinaryPublicId: 'stored',
        url: 'image',
        sortOrder: 6,
      },
    ]);
    expect(images.remove).toHaveBeenCalledWith('stored');
  });
});
