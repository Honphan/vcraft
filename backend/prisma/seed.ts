/**
 * Nạp dữ liệu ban đầu: npm run prisma:seed
 *
 * - Máy cá nhân: tài khoản, xưởng và tranh mẫu, mật khẩu Vcraft@123.
 * - Triển khai thật (CORS_ORIGIN là tên miền): chỉ tạo admin từ ADMIN_EMAIL và
 *   ADMIN_PASSWORD, vì ai cũng biết mật khẩu mẫu. Đặt SEED_DEMO=true nếu vẫn cần.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { isPublicDeployment } from '../src/config/security.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  ArtworkStatus,
  BatchStatus,
  StepKind,
  UserRole,
  UserStatus,
  WorkshopApproval,
} from '../src/generated/prisma/enums.js';
import {
  OLD_STORIES,
  SEED_WORKSHOPS,
  SITE_IMAGES_URL,
  STEP_IMAGES,
  WOODBLOCK_IMAGES,
  type SeedArtwork,
} from './seed-workshops.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const SEED_ARTWORKS: (SeedArtwork & { workshopIndex: number })[] = [
  {
    workshopIndex: 0,
    slug: 'dam-cuoi-chuot',
    title: 'Đám cưới chuột',
    theme: 'Châm biếm & Phê phán',
    story:
      'Bức tranh châm biếm nổi tiếng bậc nhất của dòng tranh dân gian Đông Hồ, mô tả đoàn rước dâu nhà chuột vừa thổi kèn, khiêng kiệu, vừa phải dâng cá và chim làm lễ vật cống nạp cho con mèo lớn ngồi chắn lối.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 5 lớp thủ công, ép tay bằng xơ mướp',
    displayPrice: 420000,
    coverUrl: SITE_IMAGES_URL + 'artworks/dam-cuoi-chuot.webp',
    batchCode: 'DH-2026-001',
  },
  {
    workshopIndex: 0,
    slug: 'lon-dan-am-duong',
    title: 'Lợn đàn (Lợn âm dương)',
    theme: 'Chúc tụng',
    story:
      'Hình tượng chú lợn nái béo tốt với vòng xoáy âm dương trên thân cùng đàn lợn con quây quần bên tàu lá ráy gửi gắm ước vọng năm mới no đủ, sinh sôi nảy nở và gia đạo sung túc.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In 4 bản màu tuần tự, hong nắng tự nhiên',
    displayPrice: 360000,
    coverUrl: SITE_IMAGES_URL + 'artworks/lon-am-duong.webp',
    batchCode: 'DH-2026-002',
  },
  {
    workshopIndex: 1,
    slug: 'ga-dai-cat',
    title: 'Gà Đại Cát',
    theme: 'Chúc tụng',
    story:
      'Chú gà trống oai vệ với bộ lông đuôi cong vút, mào đỏ rực và hai chữ Hán "Đại Cát" tượng trưng cho ngũ đức của người quân tử: Văn, Võ, Dũng, Nhân, Tín.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 5 bản, nhấn màu son ở mào và tích gà',
    displayPrice: 390000,
    coverUrl: SITE_IMAGES_URL + 'artworks/ga-dai-cat.webp',
    batchCode: 'DH-2026-003',
  },
  {
    workshopIndex: 3,
    slug: 'ga-dan',
    title: 'Gà đàn (Gà mái & đàn con)',
    theme: 'Chúc tụng',
    story:
      'Bức tranh khắc họa cảnh gà mẹ dang cánh chở che, gọi đàn gà con quây quần ríu rít tìm mồi — biểu tượng ấm áp của tình mẫu tử, gia đình sum vầy và phúc lộc dài lâu.',
    paperType: 'Giấy dó quét điệp cổ truyền',
    technique: 'In 4 lớp thủ công, quét nền điệp mỏng giữ vân chổi lá thông',
    displayPrice: 350000,
    coverUrl: SITE_IMAGES_URL + 'artworks/ga-dan.webp',
  },
  {
    workshopIndex: 2,
    slug: 'ly-ngu-vong-nguyet',
    title: 'Lý ngư vọng nguyệt',
    theme: 'Thờ cúng & Nghi lễ',
    story:
      'Hình ảnh cá chép khỏe khoắn hướng về vầng trăng in đáy nước tượng trưng cho ý chí vượt vũ môn, khát vọng vươn tới sự viên mãn, thanh cao và đỗ đạt.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In 5 lớp trên khổ dài, chải điệp mịn 2 lượt',
    displayPrice: 480000,
    coverUrl: SITE_IMAGES_URL + 'artworks/ly-ngu-vong-nguyet.webp',
    batchCode: 'DH-2026-004',
  },
  {
    workshopIndex: 1,
    slug: 'hung-dua',
    title: 'Hứng dừa',
    theme: 'Sinh hoạt dân gian',
    story:
      'Cảnh sinh hoạt gia đình mộc mạc đầy tiếng cười: người chồng trèo lên ngọn dừa hái trái, người vợ ở dưới tốc váy hứng dừa cùng hai đứa con nhỏ nô đùa bên gốc cây.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 4 lớp thủ công',
    displayPrice: 340000,
    coverUrl: SITE_IMAGES_URL + 'artworks/hai-dua.webp',
  },
  {
    workshopIndex: 0,
    slug: 'vinh-hoa',
    title: 'Vinh Hoa',
    theme: 'Chúc tụng',
    story:
      'Nằm trong cặp tranh kinh điển "Vinh Hoa – Phú Quý", bức tranh vẽ bé trai bụ bẫm ôm chú gà trống bên khóm hoa cúc, gửi gắm ước mong con cháu khỏe mạnh, thông minh.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In chồng 5 lớp trên nền điệp ánh vàng nhẹ',
    displayPrice: 380000,
    coverUrl: SITE_IMAGES_URL + 'artworks/vinh-hoa.webp',
  },
  {
    workshopIndex: 1,
    slug: 'danh-ghen',
    title: 'Đánh ghen',
    theme: 'Châm biếm & Phê phán',
    story:
      'Một lát cắt châm biếm hóm hỉnh phê phán thói đa thê trong xã hội phong kiến xưa với ngôn ngữ cơ thể phóng khoáng và biểu cảm gương mặt sắc nét.',
    paperType: 'Giấy dó quét điệp cổ truyền',
    technique: 'In 4 bản khắc thủ công',
    displayPrice: 370000,
    coverUrl: SITE_IMAGES_URL + 'artworks/danh-ghen.webp',
  },
  {
    workshopIndex: 3,
    slug: 'dau-vat',
    title: 'Đấu vật',
    theme: 'Sinh hoạt dân gian',
    story:
      'Tái hiện không khí sôi nổi của sới vật hội làng đầu xuân vùng Kinh Bắc với các đô vật đóng khố cơ bắp cuồn cuộn, tôn vinh tinh thần thượng võ.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 4 lớp, ép đều tay giữ độ sắc của đường cơ',
    displayPrice: 360000,
    coverUrl: SITE_IMAGES_URL + 'artworks/dau-vat.webp',
  },
  {
    workshopIndex: 1,
    slug: 'hai-ba-trung',
    title: 'Hai Bà Trưng',
    theme: 'Lịch sử & Anh hùng',
    story:
      'Khắc họa khí phách oai hùng của Hai Bà Trưng cưỡi voi ra trận phất cờ khởi nghĩa, thể hiện niềm tự hào dân tộc trong dòng tranh lịch sử Đông Hồ.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In chồng 5 bản màu thủ công, nhấn vàng hòe ở giáp trụ',
    displayPrice: 450000,
    coverUrl: SITE_IMAGES_URL + 'artworks/hai-ba-trung.webp',
  },
  {
    workshopIndex: 2,
    slug: 'muc-dong-doc-sach',
    title: 'Mục đồng đọc sách',
    theme: 'Sinh hoạt dân gian',
    story:
      'Chú bé chăn trâu dưới tán liễu rủ tay cầm cuốn sách, treo sách lên sừng trâu miệt mài học chữ — tôn vinh truyền thống hiếu học và chí tiến thủ của người Việt.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 4 lớp, nền vàng hoa hòe tươi sáng',
    displayPrice: 350000,
    coverUrl: SITE_IMAGES_URL + 'artworks/muc-dong-doc-sach.webp',
  },
];

/** Admin đầu tiên của bản triển khai thật, phải đổi mật khẩu khi đăng nhập. */
async function seedFirstAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return false;
  if (password.length < 8 || Buffer.byteLength(password) > 72)
    throw new Error('ADMIN_PASSWORD phải dài từ 8 ký tự đến 72 byte');
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      passwordHash: await bcrypt.hash(password, 10),
      fullName: 'Ban quản lý',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      mustChangePassword: true,
    },
  });
  return true;
}

/**
 * Ảnh minh họa cho nhật ký lô mẫu. Khác ảnh nghệ nhân tải lên (riêng tư, đọc qua API), đây là ảnh
 * dùng chung đã công khai nên lưu thẳng URL. Lô đã có ảnh thì giữ nguyên.
 */
async function seedStepImages(batchCode: string, batchIndex: number) {
  const steps = await prisma.productionStep.findMany({
    where: { batch: { batchCode } },
    select: { id: true, kind: true, _count: { select: { images: true } } },
  });
  if (steps.some((step) => step._count.images)) return;
  await prisma.productionStepImage.createMany({
    data: steps.flatMap(({ id, kind }) => {
      const images = STEP_IMAGES[kind];
      if (!images) return [];
      return {
        ...images[batchIndex % images.length],
        stepId: id,
        cloudinaryPublicId: `seed/batches/${batchCode}/${id}`,
      };
    }),
  });
}

async function main() {
  const hasAdmin = await seedFirstAdmin();
  if (isPublicDeployment(process.env) && process.env.SEED_DEMO !== 'true') {
    console.log(
      hasAdmin
        ? 'Đã có tài khoản admin. Bỏ qua dữ liệu mẫu.'
        : 'Chưa đặt ADMIN_EMAIL và ADMIN_PASSWORD nên chưa tạo admin. Bỏ qua dữ liệu mẫu.',
    );
    return;
  }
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

  // Xưởng chỉ để trưng bày: trên tên miền thật không ai đăng nhập được
  const displayOnlyHash = isPublicDeployment(process.env)
    ? await bcrypt.hash(randomUUID(), 10)
    : passwordHash;
  const workshops = SEED_WORKSHOPS.map((w) => ({
    ...w,
    oldStories: OLD_STORIES[w.slug] ?? [],
    passwordHash: w.displayOnly ? displayOnlyHash : passwordHash,
  }));

  const workshopIds: string[] = [];
  for (const [index, w] of workshops.entries()) {
    const owner = await prisma.user.upsert({
      where: { email: w.email },
      update: {},
      create: {
        email: w.email,
        passwordHash: w.passwordHash,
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
    workshopIds.push(workshop.id);

    // Bổ sung cho cả xưởng mẫu đã tạo từ trước, nhưng không ghi đè thông tin xưởng tự khai.
    // Số tài khoản cố ý không có thật để không ai chuyển nhầm tiền.
    await prisma.workshop.updateMany({
      where: { id: workshop.id, contactPhone: null, bankAccountNumber: null },
      data: {
        contactPhone: `09${String(index + 1).padStart(8, '0')}`,
        bankBin: '970436',
        bankAccountNumber: String(index + 1).padStart(13, '0'),
        bankAccountHolder: 'TAI KHOAN MAU',
      },
    });

    // DB seed trước đây chỉ có một câu giới thiệu; xưởng đã tự sửa thì giữ nguyên
    await prisma.workshop.updateMany({
      where: { id: workshop.id, story: { in: w.oldStories } },
      data: { story: w.story },
    });
    const images = w.images.map(({ url, alt }, sortOrder) => ({
      url,
      alt,
      workshopId: workshop.id,
      // Khóa riêng của seed: xưởng xóa ảnh mẫu thì không xóa nhầm ảnh dùng chung
      cloudinaryPublicId: `seed/workshops/${w.slug}/${sortOrder + 1}`,
      sortOrder,
    }));
    // Ảnh mẫu đổi chỗ lưu thì DB đã seed đổi theo
    for (const { cloudinaryPublicId, url, alt } of images)
      await prisma.workshopImage.updateMany({
        where: { cloudinaryPublicId, url: { not: url } },
        data: { url, alt },
      });
    // Thêm ảnh mẫu còn thiếu, trừ khi xưởng đã tự tải ảnh lên
    const ownImages = await prisma.workshopImage.count({
      where: {
        workshopId: workshop.id,
        NOT: { cloudinaryPublicId: { startsWith: `seed/workshops/${w.slug}/` } },
      },
    });
    if (!ownImages)
      await prisma.workshopImage.createMany({ data: images, skipDuplicates: true });
  }

  if (!(await prisma.workshopCertificate.count()))
    await prisma.workshopCertificate.create({
      data: {
        workshopId: workshopIds[0],
        name: 'Nghệ nhân ưu tú (dữ liệu mẫu)',
        issuer: 'Ban quản lý làng tranh Đông Hồ',
        issuedOn: new Date('2025-01-15'),
        verifiedAt: new Date(),
        verifiedById: admin.id,
      },
    });

  // Dọn 2 slug mẫu cũ (dam-cuoi-chuot-1, dam-cuoi-chuot-2) nếu chưa phát sinh RFQ, đơn hàng
  // hoặc lô do nghệ nhân tự tạo
  for (const legacySlug of ['dam-cuoi-chuot-1', 'dam-cuoi-chuot-2']) {
    const legacy = await prisma.artwork.findUnique({
      where: { slug: legacySlug },
      include: {
        batches: { select: { batchCode: true } },
        _count: { select: { rfqs: true, orderItems: true } },
      },
    });
    if (
      legacy &&
      legacy._count.rfqs === 0 &&
      legacy._count.orderItems === 0 &&
      legacy.batches.every((b) => b.batchCode.startsWith('DH-SEED-'))
    ) {
      await prisma.$transaction([
        prisma.productionBatch.deleteMany({ where: { artworkId: legacy.id } }),
        prisma.artwork.delete({ where: { id: legacy.id } }),
      ]);
    }
  }

  // DB seed trước đây lưu URL ở các thư mục images cũ, nay không còn ảnh
  const oldImagesUrls = ['/images/', SITE_IMAGES_URL + 'images/'];
  for (const { coverUrl } of SEED_ARTWORKS) {
    await prisma.artwork.updateMany({
      where: {
        coverUrl: {
          in: oldImagesUrls.map((old) =>
            coverUrl.replace(SITE_IMAGES_URL, old),
          ),
        },
      },
      data: { coverUrl },
    });
  }

  const artworks = [
    ...SEED_ARTWORKS.map((item) => ({
      ...item,
      images: WOODBLOCK_IMAGES[item.slug],
      saleEnabled: true,
    })),
    ...workshops.flatMap((w, workshopIndex) =>
      w.artworks.map((item) => ({
        ...item,
        workshopIndex,
        saleEnabled: !w.displayOnly,
      })),
    ),
  ];
  let batchIndex = 0;
  for (const item of artworks) {
    const workshopId = workshopIds[item.workshopIndex];
    // Ảnh bìa từng nằm trong frontend/public/images, nay ở Cloudinary
    await prisma.artwork.updateMany({
      where: { slug: item.slug, coverUrl: { startsWith: '/images/artworks/' } },
      data: { coverUrl: item.coverUrl },
    });
    const artwork = await prisma.artwork.upsert({
      where: { slug: item.slug },
      update: {},
      create: {
        workshopId,
        slug: item.slug,
        title: item.title,
        theme: item.theme,
        story: item.story,
        paperType: item.paperType,
        technique: item.technique,
        displayPrice: item.displayPrice,
        saleEnabled: item.saleEnabled,
        stockQuantity: item.saleEnabled ? 25 : 0,
        coverUrl: item.coverUrl,
        status: ArtworkStatus.PUBLISHED,
        firstPublishedAt: new Date(),
      },
    });

    // Trang chi tiết chỉ hiện album khi album có ảnh, nên ảnh bìa phải đứng đầu.
    // Xưởng đã tự thêm ảnh hoặc đổi ảnh bìa thì giữ nguyên.
    if (
      item.images &&
      artwork.coverUrl === item.coverUrl &&
      !(await prisma.artworkImage.count({ where: { artworkId: artwork.id } }))
    )
      await prisma.artworkImage.createMany({
        data: [{ url: item.coverUrl, alt: item.title }, ...item.images].map(
          ({ url, alt }, sortOrder) => ({
            artworkId: artwork.id,
            url,
            alt,
            cloudinaryPublicId: `seed/artworks/${item.slug}/${sortOrder + 1}`,
            sortOrder,
          }),
        ),
      });

    if (item.batchCode) {
      const existingBatch = await prisma.productionBatch.findUnique({
        where: { batchCode: item.batchCode },
      });
      if (!existingBatch) {
        await prisma.productionBatch.create({
          data: {
            artworkId: artwork.id,
            batchCode: item.batchCode,
            quantity: 100,
            status: BatchStatus.COMPLETED,
            startedAt: new Date('2026-10-01'),
            completedAt: new Date('2026-10-20'),
            publicVisible: true,
            steps: {
              create: [
                {
                  kind: StepKind.PAPER_COATING,
                  title: 'Quét điệp lên giấy dó',
                  description: 'Giã mịn vỏ điệp biển trộn hồ nếp, quét đều 2 nước bằng chổi lá thông.',
                  occurredAt: new Date('2026-10-01'),
                  sortOrder: 1,
                },
                {
                  kind: StepKind.COLOR_PREPARATION,
                  title: 'Chế màu từ sỏi son, lá chàm, hoa hòe',
                  description: 'Pha chế 5 sắc liệu tự nhiên hoàn toàn không dùng phẩm hóa học.',
                  occurredAt: new Date('2026-10-05'),
                  sortOrder: 2,
                },
                {
                  kind: StepKind.PRINTING,
                  title: 'In lần lượt từng ván mộc bản',
                  description: 'Mỗi màu một ván gỗ thị khắc tay, ván nét đen in sau cùng để định hình.',
                  occurredAt: new Date('2026-10-10'),
                  sortOrder: 3,
                },
                {
                  kind: StepKind.DRYING,
                  title: 'Phơi tranh dưới nắng nhẹ',
                  description: 'Phơi trên giàn tre để giữ độ bóng ánh trai của lớp điệp.',
                  occurredAt: new Date('2026-10-15'),
                  sortOrder: 4,
                },
                {
                  kind: StepKind.FINISHING,
                  title: 'Kiểm định, đóng ống trúc bảo quản',
                  description: 'Kiểm tra sắc nét từng bản in và dán tem mã QR truy xuất nguồn gốc.',
                  occurredAt: new Date('2026-10-20'),
                  sortOrder: 5,
                },
              ],
            },
          },
        });
      }
      await seedStepImages(item.batchCode, batchIndex++);
    }
  }

  const newsPosts = [
    {
      slug: 'gia-giay-do-thang-12',
      title: 'Thông báo giá giấy dó tháng 12/2026',
      body: 'Giá giấy dó nhập từ làng Yên Thái tăng nhẹ so với tháng trước. Các xưởng chủ động dự trù nguyên liệu cho đợt in tranh Tết.',
    },
    {
      slug: 'trien-lam-tranh-tet-dong-ho-2026',
      title: 'Triển lãm Tranh Tết Đông Hồ & Mộc bản di sản 2026',
      body: 'Hơn 60 bản in cổ trên giấy điệp và 12 bộ ván khắc gỗ thị quý hiếm được giới thiệu cùng mã QR truy xuất từng công đoạn làm tranh tại Song Hồ.',
    },
    {
      slug: 'so-hoa-nhat-ky-lo-in-qr',
      title: 'Số hóa nhật ký lô in bằng mã QR truy xuất nguồn gốc',
      body: 'Từ mùa tranh năm nay, mỗi lô in tại các xưởng được xác minh đều đính kèm nhật ký 5 công đoạn giúp khách hàng dễ dàng phân biệt tranh in tay truyền thống.',
    },
  ];

  for (const post of newsPosts) {
    await prisma.newsPost.upsert({
      where: { slug: post.slug },
      update: {},
      create: {
        authorId: admin.id,
        slug: post.slug,
        title: post.title,
        body: post.body,
        isPublished: true,
        publishedAt: new Date(),
      },
    });
  }

  console.log(
    `Seed xong ${workshops.length} xưởng và ${artworks.length} tranh Đông Hồ. Đăng nhập: admin@vcraft.vn / Vcraft@123`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
