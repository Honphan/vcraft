import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ImageProcessingService } from '../../storage/image-processing.service.js';
import type { WorkshopsService } from '../workshops/workshops.service.js';
import { RfqsService } from './rfqs.service.js';

function fixture() {
  const draft = {
    status: 'DRAFT',
    version: 2,
    referenceImageUrl: 'old-url',
    referenceImagePublicId: 'old',
  };
  const tx = {
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn().mockResolvedValue([{ ...draft, hasReference: true }]),
    rfq: { update: vi.fn().mockResolvedValue({ version: 3 }) },
  };
  const db = {
    rfq: { findFirst: vi.fn().mockResolvedValue(draft) },
    $transaction: vi.fn((callback) => callback(tx)),
  };
  const images = {
    storeReference: vi
      .fn()
      .mockResolvedValue({ publicId: 'new', url: 'signed-url' }),
    removeReference: vi.fn(),
    streamPrivate: vi.fn().mockResolvedValue('stream'),
  };
  const service = new RfqsService(
    db as unknown as PrismaService,
    {} as WorkshopsService,
    images as unknown as ImageProcessingService,
  );
  const save = (replace = true) =>
    service.saveReference('buyer', 'rfq', {} as Express.Multer.File, replace);
  return { db, tx, images, save, service };
}

describe('RFQ reference', () => {
  it('chỉ buyer sở hữu bản nháp được thay ảnh', async () => {
    const { db, images, save } = fixture();
    db.rfq.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status: 'SENT' });
    await expect(save()).rejects.toMatchObject({ status: 404 });
    expect(db.rfq.findFirst).toHaveBeenCalledWith({
      where: { buyerId: 'buyer', id: 'rfq' },
      omit: { referenceImagePublicId: false },
    });
    await expect(save()).rejects.toMatchObject({ status: 409 });
    await expect(save(false)).rejects.toMatchObject({ status: 409 });
    expect(images.storeReference).not.toHaveBeenCalled();
  });
  it('giữ ảnh cũ nếu bản nháp đổi trong lúc upload', async () => {
    const { tx, images, save } = fixture();
    tx.$queryRaw.mockResolvedValue([
      { version: 3, status: 'DRAFT', hasReference: true },
    ]);
    await expect(save()).rejects.toMatchObject({ status: 409 });
    expect(tx.rfq.update).not.toHaveBeenCalled();
    expect(images.removeReference.mock.calls).toEqual([['new']]);
  });
  it('lưu public_id và đường dẫn API rồi mới xóa ảnh cũ', async () => {
    const { tx, images, save } = fixture();
    await save();
    expect(tx.rfq.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          referenceImagePublicId: 'new',
          referenceImageUrl: '/api/rfqs/rfq/reference-image',
          version: { increment: 1 },
        },
      }),
    );
    expect(images.removeReference.mock.calls).toEqual([['old']]);
    expect(tx.rfq.update).toHaveBeenCalledBefore(images.removeReference);
  });
  it('xóa cả hai trường khi gỡ ảnh', async () => {
    const { tx, images, service } = fixture();
    await service.removeReference('buyer', 'rfq');
    expect(tx.rfq.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          referenceImagePublicId: null,
          referenceImageUrl: null,
          version: { increment: 1 },
        },
      }),
    );
    expect(images.removeReference).toHaveBeenCalledWith('old');
  });
});

it('chỉ stream cho xưởng được mời đủ điều kiện và RFQ đã gửi, chưa hủy', async () => {
  const { db, service, images } = fixture();
  const user = {
    id: 'artisan',
    role: 'ARTISAN' as const,
    email: 'artisan@example.org',
  };
  await expect(service.referenceImage(user, 'rfq')).resolves.toBe('stream');
  const { where } = db.rfq.findFirst.mock.calls[0][0];
  expect(where.invitations.some.workshop).toEqual({
    ownerId: user.id,
    approvalStatus: 'APPROVED',
    owner: { status: 'ACTIVE' },
  });
  expect(where.status.in).toEqual([
    'SENT',
    'BIDDING',
    'ACCEPTED',
    'IN_PRODUCTION',
    'DELIVERED',
  ]);
  db.rfq.findFirst.mockResolvedValue(null);
  await expect(service.referenceImage(user, 'rfq')).rejects.toMatchObject({
    status: 404,
  });
  expect(images.streamPrivate).toHaveBeenCalledTimes(1);
});
