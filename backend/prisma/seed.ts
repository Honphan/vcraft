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

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

// Ảnh mẫu nằm trên Cloudinary, thư mục vcraft/artworks. DB chỉ lưu URL.
const SITE_IMAGES_URL =
  'https://res.cloudinary.com/dq5jpjdgu/image/upload/v1/vcraft/';

interface SeedArtwork {
  workshopIndex: number;
  slug: string;
  title: string;
  theme: string;
  story: string;
  paperType: string;
  technique: string;
  displayPrice: number;
  coverUrl: string;
  batchCode?: string;
}

const SEED_WORKSHOPS = [
  {
    email: 'nghenhan1@vcraft.vn',
    fullName: 'Nguyễn Văn A',
    slug: 'xuong-tranh-nguyen-van-a',
    name: 'Xưởng tranh Nguyễn Văn A',
    story: 'Gia đình bốn đời giữ nghề in tranh khắc gỗ dân gian Đông Hồ, lưu giữ hàng trăm bản khắc cổ.',
    address: 'Thôn Đông Hồ, xã Song Hồ, Thuận Thành, Bắc Ninh',
    latitude: 21.0546,
    longitude: 106.087,
    visitingEnabled: true,
    visitingHours: '08:00 – 17:00, thứ 2 – chủ nhật',
  },
  {
    email: 'nghenhan2@vcraft.vn',
    fullName: 'Trần Thị B',
    slug: 'xuong-tranh-tran-thi-b',
    name: 'Xưởng tranh Trần Thị B',
    story: 'Chuyên tranh chúc tụng ngày Tết, giấy dó quét điệp làm thủ công và dòng tranh sinh hoạt làng quê.',
    address: 'Xóm Đông Khê, xã Song Hồ, Thuận Thành, Bắc Ninh',
    latitude: 21.0559,
    longitude: 106.0852,
    visitingEnabled: true,
    visitingHours: '08:30 – 17:00, thứ 2 – chủ nhật',
  },
  {
    email: 'nghenhan3@vcraft.vn',
    fullName: 'Trần Đình Thọ',
    slug: 'xuong-giay-diep-tran-dinh',
    name: 'Xưởng Giấy Điệp & Bản In Trần Đình',
    story: 'Chuyên sản xuất giấy điệp ánh trai thượng hạng, pha chế màu khoáng – thảo mộc và in tranh khổ dài.',
    address: 'Ngõ Bến Đò, làng Đông Hồ, Song Hồ, Bắc Ninh',
    latitude: 21.0572,
    longitude: 106.0884,
    visitingEnabled: false,
    visitingHours: 'Đón khách theo lịch hẹn trước (Thứ 3 – Thứ 7)',
  },
  {
    email: 'nghenhan4@vcraft.vn',
    fullName: 'Bùi Thị Lan',
    slug: 'khong-gian-di-san-bui-thi-lan',
    name: 'Không gian Di sản trẻ Bùi Thị Lan',
    story: 'Kết nối thế hệ trẻ với tranh dân gian qua trải nghiệm in mộc bản cuối tuần và số hóa nhật ký từng lô tranh.',
    address: 'Đường Đê Sông Đuống, Song Hồ, Thuận Thành, Bắc Ninh',
    latitude: 21.0539,
    longitude: 106.0836,
    visitingEnabled: true,
    visitingHours: '09:00 – 16:30, thứ 6 – chủ nhật',
  },
] as const;

const SEED_ARTWORKS: SeedArtwork[] = [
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

  const workshopIds: string[] = [];
  for (const w of SEED_WORKSHOPS) {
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
    workshopIds.push(workshop.id);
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

  for (const item of SEED_ARTWORKS) {
    const workshopId = workshopIds[item.workshopIndex];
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
        saleEnabled: true,
        stockQuantity: 25,
        coverUrl: item.coverUrl,
        status: ArtworkStatus.PUBLISHED,
        firstPublishedAt: new Date(),
      },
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
    `Seed xong ${SEED_WORKSHOPS.length} xưởng và ${SEED_ARTWORKS.length} tranh Đông Hồ. Đăng nhập: admin@vcraft.vn / Vcraft@123`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
