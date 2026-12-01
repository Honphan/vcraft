/**
 * Dữ liệu mẫu cho môi trường dev: npm run prisma:seed
 * Mật khẩu mọi tài khoản: Vcraft@123
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  ArtworkStatus,
  BatchStatus,
  StepKind,
  UserRole,
  UserStatus,
  WorkshopApproval,
} from '../src/generated/prisma/enums.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  const passwordHash = await bcrypt.hash('Vcraft@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@vcraft.vn' },
    update: {},
    create: {
      email: 'admin@vcraft.vn',
      passwordHash,
      fullName: 'Ban quản lý làng tranh Đông Hồ',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  await prisma.user.upsert({
    where: { email: 'buyer@vcraft.vn' },
    update: {},
    create: {
      email: 'buyer@vcraft.vn',
      passwordHash,
      fullName: 'Khách mua sỉ',
      role: UserRole.BUYER,
      status: UserStatus.ACTIVE,
    },
  });

  const workshops = [
    {
      email: 'nghenhan1@vcraft.vn',
      fullName: 'Nguyễn Văn A',
      slug: 'xuong-tranh-nguyen-van-a',
      name: 'Xưởng tranh Nguyễn Văn A',
      story: 'Gia đình bốn đời giữ nghề in tranh khắc gỗ dân gian Đông Hồ.',
      address: 'Thôn Đông Hồ, xã Song Hồ, Thuận Thành, Bắc Ninh',
      latitude: 21.0546,
      longitude: 106.087,
      visitingEnabled: true,
      visitingHours: '8:00 – 17:00, thứ 2 – chủ nhật',
    },
    {
      email: 'nghenhan2@vcraft.vn',
      fullName: 'Trần Thị B',
      slug: 'xuong-tranh-tran-thi-b',
      name: 'Xưởng tranh Trần Thị B',
      story: 'Chuyên tranh chúc tụng ngày Tết, giấy dó quét điệp làm thủ công.',
      address: 'Thôn Đông Hồ, xã Song Hồ, Thuận Thành, Bắc Ninh',
      latitude: 21.0559,
      longitude: 106.0852,
      visitingEnabled: false,
      visitingHours: null,
    },
  ];

  for (const [index, w] of workshops.entries()) {
    const owner = await prisma.user.upsert({
      where: { email: w.email },
      update: {},
      create: {
        email: w.email,
        passwordHash,
        fullName: w.fullName,
        role: UserRole.ARTISAN,
        status: UserStatus.ACTIVE,
      },
    });

    const workshop = await prisma.workshop.upsert({
      where: { slug: w.slug },
      update: {},
      create: {
        ownerId: owner.id,
        slug: w.slug,
        name: w.name,
        story: w.story,
        address: w.address,
        latitude: w.latitude,
        longitude: w.longitude,
        visitingEnabled: w.visitingEnabled,
        visitingHours: w.visitingHours,
        approvalStatus: WorkshopApproval.APPROVED,
        approvedById: admin.id,
        approvedAt: new Date(),
      },
    });

    const artwork = await prisma.artwork.upsert({
      where: { slug: `dam-cuoi-chuot-${index + 1}` },
      update: {},
      create: {
        workshopId: workshop.id,
        slug: `dam-cuoi-chuot-${index + 1}`,
        title: index === 0 ? 'Đám cưới chuột' : 'Lợn đàn',
        theme: 'Sinh hoạt',
        story: 'Một trong những bức tranh Đông Hồ nổi tiếng nhất.',
        paperType: 'Giấy dó quét điệp',
        technique: 'In khắc gỗ nhiều màu',
        displayPrice: 150000,
        status: ArtworkStatus.PUBLISHED,
      },
    });

    const batchCode = `DH-SEED-000${index + 1}`;
    const existing = await prisma.productionBatch.findUnique({
      where: { batchCode },
    });
    if (!existing) {
      await prisma.productionBatch.create({
        data: {
          artworkId: artwork.id,
          batchCode,
          quantity: 100,
          status: BatchStatus.COMPLETED,
          startedAt: new Date('2026-10-01'),
          completedAt: new Date('2026-10-20'),
          steps: {
            create: [
              { kind: StepKind.PAPER_COATING, title: 'Quét điệp lên giấy dó', occurredAt: new Date('2026-10-01'), sortOrder: 1 },
              { kind: StepKind.COLOR_PREPARATION, title: 'Chế màu từ sỏi son, lá chàm, gạch non', occurredAt: new Date('2026-10-05'), sortOrder: 2 },
              { kind: StepKind.PRINTING, title: 'In lần lượt từng ván màu', occurredAt: new Date('2026-10-10'), sortOrder: 3 },
              { kind: StepKind.DRYING, title: 'Phơi tranh', occurredAt: new Date('2026-10-15'), sortOrder: 4 },
              { kind: StepKind.FINISHING, title: 'Hoàn thiện, đóng gói', occurredAt: new Date('2026-10-20'), sortOrder: 5 },
            ],
          },
        },
      });
    }
  }

  await prisma.newsPost.upsert({
    where: { slug: 'gia-giay-do-thang-12' },
    update: {},
    create: {
      authorId: admin.id,
      slug: 'gia-giay-do-thang-12',
      title: 'Thông báo giá giấy dó tháng 12/2026',
      body: 'Giá giấy dó nhập từ làng Yên Thái tăng nhẹ so với tháng trước...',
      isPublished: true,
      publishedAt: new Date(),
    },
  });

  console.log('Seed xong. Đăng nhập: admin@vcraft.vn / Vcraft@123');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
