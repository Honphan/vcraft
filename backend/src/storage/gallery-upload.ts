import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthUser } from '../common/types/auth-user.js';
import { Prisma } from '../generated/prisma/client.js';
import { UserRole } from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ImageProcessingService } from './image-processing.service.js';
import { MAX_IMAGES_PER_REQUEST } from './upload.config.js';

type Tx = Prisma.TransactionClient;
type ImageRow = {
  id: string;
  cloudinaryPublicId: string;
  url: string;
  sortOrder: number;
};

interface Gallery<T> {
  parent: Prisma.Sql;
  folder: string;
  limit: number;
  privateUrl?: (id: string) => string;
  orders(db: Tx): Promise<{ sortOrder: number }[]>;
  save(tx: Tx, rows: ImageRow[]): Promise<T>;
}

// Các truy vấn cha đều dùng alias w cho xưởng sở hữu.
export function workshopAccess(user: AuthUser) {
  if (user.role === UserRole.ADMIN) return Prisma.sql`TRUE`;
  if (user.role !== UserRole.ARTISAN) throw new ForbiddenException();
  return Prisma.sql`w.owner_id = ${user.id}::uuid`;
}

export async function uploadGallery<T>(
  prisma: PrismaService,
  images: ImageProcessingService,
  files: Express.Multer.File[],
  gallery: Gallery<T>,
) {
  async function check(db: Tx, lock: boolean) {
    const parent = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
      ${gallery.parent} ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
    `);
    if (!parent.length)
      throw new NotFoundException('Không tìm thấy đối tượng nhận ảnh');
    if (!files.length || files.length > MAX_IMAGES_PER_REQUEST)
      throw new BadRequestException(
        `Mỗi lần cần gửi từ 1 đến ${MAX_IMAGES_PER_REQUEST} ảnh`,
      );
    const orders = await gallery.orders(db);
    if (orders.length + files.length > gallery.limit)
      throw new ConflictException(`Chỉ được lưu tối đa ${gallery.limit} ảnh`);
    return Math.max(-1, ...orders.map((row) => row.sortOrder)) + 1;
  }

  await check(prisma, false);
  const normalized: Buffer[] = [];
  for (const file of files) normalized.push(await images.validateImage(file));
  const stored: Omit<ImageRow, 'sortOrder'>[] = [];
  try {
    for (const buffer of normalized) {
      const id = randomUUID();
      if (gallery.privateUrl) {
        const upload = await images.storePrivate(buffer, gallery.folder);
        stored.push({
          id,
          cloudinaryPublicId: upload.publicId ?? upload.key,
          url: gallery.privateUrl(id),
        });
      } else {
        const upload = await images.storeGalleryImage(buffer, gallery.folder);
        stored.push({ id, cloudinaryPublicId: upload.key, url: upload.url });
      }
    }
    // Đọc lại sau khi lấy khóa, không giữ transaction trong lúc gọi Cloudinary.
    return await prisma.$transaction(
      async (tx) => {
        const start = await check(tx, true);
        return gallery.save(
          tx,
          stored.map((img, i) => ({
            ...img,
            sortOrder: start + i,
          })),
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  } catch (error) {
    await Promise.allSettled(
      stored.map((img) =>
        gallery.privateUrl
          ? images.removeReference(img.cloudinaryPublicId)
          : images.remove(img.cloudinaryPublicId),
      ),
    );
    throw error;
  }
}
