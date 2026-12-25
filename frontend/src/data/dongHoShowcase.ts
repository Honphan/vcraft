import type { Artwork, NewsPost, Workshop } from '@/types/api'
import { siteImage } from '@/lib/siteImage'

export interface ArchivalArtworkMeta {
  era: string
  hanNom: string
  dimensions: string
  aspectRatio: 'landscape' | 'portrait'
  woodblockCount: number
  batchCode?: string
  coverAlt?: string
}

export const ARCHIVAL_META: Record<string, ArchivalArtworkMeta> = {
  'dam-cuoi-chuot': {
    era: 'Thế kỷ XVII',
    hanNom: '鼠婚圖',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 5,
    batchCode: 'DH-2026-001',
    coverAlt: 'Tranh dân gian Đông Hồ Đám cưới chuột với đoàn chuột rước dâu và con mèo phía trước',
  },
  'lon-dan-am-duong': {
    era: 'Thế kỷ XVIII',
    hanNom: '陰陽豬',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 4,
    batchCode: 'DH-2026-002',
    coverAlt: 'Tranh dân gian Đông Hồ Lợn đàn với họa tiết xoáy âm dương trên thân',
  },
  'ga-dai-cat': {
    era: 'Thế kỷ XVIII',
    hanNom: '大吉圖',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 5,
    batchCode: 'DH-2026-003',
    coverAlt: 'Tranh dân gian Đông Hồ Gà Đại Cát với hình gà trống oai vệ và chữ Đại Cát',
  },
  'ga-dan': {
    era: 'Thế kỷ XVIII',
    hanNom: '母子雞',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 4,
    batchCode: 'DH-2026-002',
    coverAlt: 'Tranh dân gian Đông Hồ Gà đàn với gà mái và các chú gà con quây quần',
  },
  'ly-ngu-vong-nguyet': {
    era: 'Thế kỷ XVII',
    hanNom: '鯉魚望月',
    dimensions: '28 × 52 cm',
    aspectRatio: 'portrait',
    woodblockCount: 5,
    batchCode: 'DH-2026-004',
    coverAlt: 'Tranh dân gian Đông Hồ Lý ngư vọng nguyệt với hình cá chép trông trăng',
  },
  'hung-dua': {
    era: 'Thế kỷ XIX',
    hanNom: '採椰圖',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 4,
    batchCode: 'DH-2026-001',
    coverAlt: 'Tranh dân gian Đông Hồ Hứng dừa mô tả gia đình hái dừa dưới nắng hè',
  },
  'vinh-hoa': {
    era: 'Thế kỷ XVIII',
    hanNom: '榮華圖',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 5,
    batchCode: 'DH-2026-003',
    coverAlt: 'Tranh dân gian Đông Hồ Vinh Hoa vẽ em bé ôm gà trống',
  },
  'danh-ghen': {
    era: 'Thế kỷ XIX',
    hanNom: '妒忌圖',
    dimensions: '37 × 26 cm',
    aspectRatio: 'portrait',
    woodblockCount: 4,
    batchCode: 'DH-2026-001',
    coverAlt: 'Tranh dân gian Đông Hồ Đánh ghen mang tính châm biếm xã hội',
  },
  'dau-vat': {
    era: 'Thế kỷ XVIII',
    hanNom: '角力圖',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 4,
    batchCode: 'DH-2026-004',
    coverAlt: 'Tranh dân gian Đông Hồ Đấu vật mô tả các đô vật trên sới hội xuân',
  },
  'hai-ba-trung': {
    era: 'Thế kỷ XIX',
    hanNom: '二徵夫人',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 5,
    batchCode: 'DH-2026-003',
    coverAlt: 'Tranh dân gian Đông Hồ Hai Bà Trưng cưỡi voi ra trận',
  },
  'muc-dong-doc-sach': {
    era: 'Thế kỷ XVIII',
    hanNom: '牧童讀書',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 4,
    batchCode: 'DH-2026-002',
    coverAlt: 'Tranh dân gian Đông Hồ Mục đồng đọc sách với cậu bé chăn trâu chăm học dưới tán liễu',
  },
}

const FALLBACK_COVERS_BY_SLUG: Record<string, string> = {
  'dam-cuoi-chuot': siteImage('artworks/dam-cuoi-chuot.webp'),
  'lon-dan-am-duong': siteImage('artworks/lon-am-duong.webp'),
  'ga-dai-cat': siteImage('artworks/ga-dai-cat.webp'),
  'ga-dan': siteImage('artworks/ga-dan.webp'),
  'ly-ngu-vong-nguyet': siteImage('artworks/ly-ngu-vong-nguyet.webp'),
  'hung-dua': siteImage('artworks/hai-dua.webp'),
  'vinh-hoa': siteImage('artworks/vinh-hoa.webp'),
  'danh-ghen': siteImage('artworks/danh-ghen.webp'),
  'dau-vat': siteImage('artworks/dau-vat.webp'),
  'hai-ba-trung': siteImage('artworks/hai-ba-trung.webp'),
  'muc-dong-doc-sach': siteImage('artworks/muc-dong-doc-sach.webp'),
}

export function getArtworkCoverUrl(artwork: Pick<Artwork, 'slug' | 'coverUrl' | 'images'>): string {
  return (
    artwork.coverUrl ||
    artwork.images?.[0]?.url ||
    FALLBACK_COVERS_BY_SLUG[artwork.slug] ||
    siteImage('artworks/dam-cuoi-chuot.webp')
  )
}

export function getArtworkSizeClassLabel(artwork: Pick<Artwork, 'slug'>): string {
  const meta = ARCHIVAL_META[artwork.slug]
  if (!meta) return 'Khổ nhỡ'
  if (meta.dimensions.includes('52')) return 'Khổ dài'
  if (meta.aspectRatio === 'portrait') return 'Khổ đứng'
  return 'Khổ nhỡ'
}

export const SHOWCASE_WORKSHOPS: Workshop[] = [
  {
    id: 'ws-01',
    ownerId: 'user-artisan-01',
    slug: 'xuong-nguyen-dang',
    name: 'Xưởng tranh dòng họ Nguyễn Đăng',
    story:
      'Lưu giữ hơn 140 bộ ván khắc gỗ thị cổ và chuyên phục dựng các dòng tranh chúc tụng, châm biếm kinh điển trên giấy điệp hai nước.',
    address: 'Xóm Đông Khê, phường Song Hồ, Thuận Thành, Bắc Ninh',
    latitude: '21.056800',
    longitude: '106.077800',
    visitingEnabled: true,
    visitingHours: '08:00 – 17:30 (Thứ 2 – Chủ nhật)',
    approvalStatus: 'APPROVED',
    approvedAt: '2026-10-01T08:00:00+07:00',
    createdAt: '2026-10-01T08:00:00+07:00',
    owner: { fullName: 'Nghệ nhân Nguyễn Đăng Tâm' },
    images: [
      {
        id: 'ws-img-01',
        cloudinaryPublicId: 'showcase/ws-01',
        url: siteImage('craft/workshop-courtyard.webp'),
        alt: 'Sân gạch xưởng tranh dòng họ Nguyễn Đăng',
        sortOrder: 1,
      },
    ],
  },
  {
    id: 'ws-02',
    ownerId: 'user-artisan-02',
    slug: 'xuong-nguyen-huu',
    name: 'Nhà lưu giữ mộc bản Nguyễn Hữu',
    story:
      'Nổi tiếng với các bộ tranh sinh hoạt làng quê, tranh lịch sử anh hùng và không gian trình diễn 5 công đoạn in tranh dân gian.',
    address: 'Khu phố Đông Hồ, phường Song Hồ, Thuận Thành, Bắc Ninh',
    latitude: '21.055100',
    longitude: '106.075200',
    visitingEnabled: true,
    visitingHours: '08:30 – 17:00 (Thứ 2 – Chủ nhật)',
    approvalStatus: 'APPROVED',
    approvedAt: '2026-10-01T08:00:00+07:00',
    createdAt: '2026-10-01T08:00:00+07:00',
    owner: { fullName: 'Nghệ nhân Nguyễn Hữu Quả' },
    images: [
      {
        id: 'ws-img-02',
        cloudinaryPublicId: 'showcase/ws-02',
        url: siteImage('craft/step-drying.webp'),
        alt: 'Giàn phơi tranh nhà lưu giữ mộc bản Nguyễn Hữu',
        sortOrder: 1,
      },
    ],
  },
  {
    id: 'ws-03',
    ownerId: 'user-artisan-03',
    slug: 'xuong-tran-dinh',
    name: 'Xưởng Giấy Điệp & Bản In Trần Đình',
    story:
      'Chuyên sản xuất giấy điệp ánh trai thượng hạng, pha chế màu khoáng – thảo mộc và điều phối các lô in quà tặng văn hóa.',
    address: 'Ngõ Bến Đò, làng Đông Hồ, Song Hồ, Bắc Ninh',
    latitude: '21.058300',
    longitude: '106.080400',
    visitingEnabled: false,
    visitingHours: 'Đón khách theo lịch hẹn trước (Thứ 3 – Thứ 7)',
    approvalStatus: 'APPROVED',
    approvedAt: '2026-10-01T08:00:00+07:00',
    createdAt: '2026-10-01T08:00:00+07:00',
    owner: { fullName: 'Nghệ nhân Trần Đình Thọ' },
    images: [
      {
        id: 'ws-img-03',
        cloudinaryPublicId: 'showcase/ws-03',
        url: siteImage('craft/step-diep-paper.webp'),
        alt: 'Nghệ nhân quét bột điệp trên giấy dó tại Xưởng Trần Đình',
        sortOrder: 1,
      },
    ],
  },
  {
    id: 'ws-04',
    ownerId: 'user-artisan-04',
    slug: 'xuong-bui-thi-lan',
    name: 'Không gian Di sản trẻ Bùi Thị Lan',
    story:
      'Kết nối thế hệ trẻ với tranh dân gian qua các buổi workshop cuối tuần, phục chế bản in cổ và nhật ký số từng lô tranh.',
    address: 'Đường Đê Sông Đuống, Song Hồ, Thuận Thành, Bắc Ninh',
    latitude: '21.053900',
    longitude: '106.079600',
    visitingEnabled: true,
    visitingHours: '09:00 – 16:30 (Thứ 6 – Chủ nhật)',
    approvalStatus: 'APPROVED',
    approvedAt: '2026-10-01T08:00:00+07:00',
    createdAt: '2026-10-01T08:00:00+07:00',
    owner: { fullName: 'Nghệ nhân trẻ Bùi Thị Lan' },
    images: [
      {
        id: 'ws-img-04',
        cloudinaryPublicId: 'showcase/ws-04',
        url: siteImage('craft/step-pigments-printing.webp'),
        alt: 'Các bát màu tự nhiên tại Không gian Di sản trẻ Bùi Thị Lan',
        sortOrder: 1,
      },
    ],
  },
]

const nowIso = '2026-11-20T09:00:00+07:00'

export const SHOWCASE_ARTWORKS: Artwork[] = [
  {
    id: 'art-01',
    workshopId: 'ws-01',
    slug: 'dam-cuoi-chuot',
    title: 'Đám cưới chuột',
    theme: 'Châm biếm & Phê phán',
    story:
      'Bức tranh châm biếm nổi tiếng bậc nhất của dòng tranh dân gian Đông Hồ, mô tả đoàn rước dâu nhà chuột vừa thổi kèn, khiêng kiệu, vừa phải dâng cá và chim làm lễ vật cống nạp cho con mèo lớn ngồi chắn lối.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 5 lớp thủ công, ép tay bằng xơ mướp',
    displayPrice: '420000.00',
    coverUrl: siteImage('artworks/dam-cuoi-chuot.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-01', slug: 'xuong-nguyen-dang', name: 'Xưởng tranh dòng họ Nguyễn Đăng' },
    batches: [{ batchCode: 'DH-2026-001', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-02',
    workshopId: 'ws-01',
    slug: 'lon-dan-am-duong',
    title: 'Lợn đàn (Lợn âm dương)',
    theme: 'Chúc tụng',
    story:
      'Hình tượng chú lợn nái béo tốt với vòng xoáy âm dương trên thân cùng đàn lợn con quây quần bên tàu lá ráy gửi gắm ước vọng năm mới no đủ, sinh sôi nảy nở và gia đạo sung túc.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In 4 bản màu tuần tự, hong nắng tự nhiên',
    displayPrice: '360000.00',
    coverUrl: siteImage('artworks/lon-am-duong.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-01', slug: 'xuong-nguyen-dang', name: 'Xưởng tranh dòng họ Nguyễn Đăng' },
    batches: [{ batchCode: 'DH-2026-002', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-03',
    workshopId: 'ws-02',
    slug: 'ga-dai-cat',
    title: 'Gà Đại Cát',
    theme: 'Chúc tụng',
    story:
      'Chú gà trống oai vệ với bộ lông đuôi cong vút, mào đỏ rực và hai chữ Hán "Đại Cát" tượng trưng cho ngũ đức của người quân tử: Văn, Võ, Dũng, Nhân, Tín.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 5 bản, nhấn màu son ở mào và tích gà',
    displayPrice: '390000.00',
    coverUrl: siteImage('artworks/ga-dai-cat.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-02', slug: 'xuong-nguyen-huu', name: 'Nhà lưu giữ mộc bản Nguyễn Hữu' },
    batches: [{ batchCode: 'DH-2026-003', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-04',
    workshopId: 'ws-04',
    slug: 'ga-dan',
    title: 'Gà đàn (Gà mái & đàn con)',
    theme: 'Chúc tụng',
    story:
      'Bức tranh khắc họa cảnh gà mẹ dang cánh chở che, gọi đàn gà con quây quần ríu rít tìm mồi — biểu tượng ấm áp của tình mẫu tử, gia đình sum vầy và phúc lộc dài lâu.',
    paperType: 'Giấy dó quét điệp cổ truyền',
    technique: 'In 4 lớp thủ công, quét nền điệp mỏng giữ vân chổi lá thông',
    displayPrice: '350000.00',
    coverUrl: siteImage('artworks/ga-dan.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-04', slug: 'xuong-bui-thi-lan', name: 'Không gian Di sản trẻ Bùi Thị Lan' },
    batches: [{ batchCode: 'DH-2026-002', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-05',
    workshopId: 'ws-03',
    slug: 'ly-ngu-vong-nguyet',
    title: 'Lý ngư vọng nguyệt',
    theme: 'Thờ cúng & Nghi lễ',
    story:
      'Hình ảnh cá chép khỏe khoắn hướng về vầng trăng in đáy nước tượng trưng cho ý chí vượt vũ môn, khát vọng vươn tới sự viên mãn, thanh cao và đỗ đạt.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In 5 lớp trên khổ dài, chải điệp mịn 2 lượt',
    displayPrice: '480000.00',
    coverUrl: siteImage('artworks/ly-ngu-vong-nguyet.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-03', slug: 'xuong-tran-dinh', name: 'Xưởng Giấy Điệp & Bản In Trần Đình' },
    batches: [{ batchCode: 'DH-2026-004', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-06',
    workshopId: 'ws-02',
    slug: 'hung-dua',
    title: 'Hứng dừa',
    theme: 'Sinh hoạt dân gian',
    story:
      'Cảnh sinh hoạt gia đình mộc mạc đầy tiếng cười: người chồng trèo lên ngọn dừa hái trái, người vợ ở dưới tốc váy hứng dừa cùng hai đứa con nhỏ nô đùa bên gốc cây.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 4 lớp thủ công',
    displayPrice: '340000.00',
    coverUrl: siteImage('artworks/hai-dua.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-02', slug: 'xuong-nguyen-huu', name: 'Nhà lưu giữ mộc bản Nguyễn Hữu' },
    batches: [{ batchCode: 'DH-2026-001', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-07',
    workshopId: 'ws-01',
    slug: 'vinh-hoa',
    title: 'Vinh Hoa',
    theme: 'Chúc tụng',
    story:
      'Nằm trong cặp tranh kinh điển "Vinh Hoa – Phú Quý", bức tranh vẽ bé trai bụ bẫm ôm chú gà trống bên khóm hoa cúc, gửi gắm ước mong con cháu khỏe mạnh, thông minh.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In chồng 5 lớp trên nền điệp ánh vàng nhẹ',
    displayPrice: '380000.00',
    coverUrl: siteImage('artworks/vinh-hoa.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-01', slug: 'xuong-nguyen-dang', name: 'Xưởng tranh dòng họ Nguyễn Đăng' },
    batches: [{ batchCode: 'DH-2026-003', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-08',
    workshopId: 'ws-02',
    slug: 'danh-ghen',
    title: 'Đánh ghen',
    theme: 'Châm biếm & Phê phán',
    story:
      'Một lát cắt châm biếm hóm hỉnh phê phán thói đa thê trong xã hội phong kiến xưa với ngôn ngữ cơ thể phóng khoáng và biểu cảm gương mặt sắc nét.',
    paperType: 'Giấy dó quét điệp cổ truyền',
    technique: 'In 4 bản khắc thủ công',
    displayPrice: '370000.00',
    coverUrl: siteImage('artworks/danh-ghen.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-02', slug: 'xuong-nguyen-huu', name: 'Nhà lưu giữ mộc bản Nguyễn Hữu' },
    batches: [{ batchCode: 'DH-2026-001', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-09',
    workshopId: 'ws-04',
    slug: 'dau-vat',
    title: 'Đấu vật',
    theme: 'Sinh hoạt dân gian',
    story:
      'Tái hiện không khí sôi nổi của sới vật hội làng đầu xuân vùng Kinh Bắc với các đô vật đóng khố cơ bắp cuồn cuộn, tôn vinh tinh thần thượng võ.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 4 lớp, ép đều tay giữ độ sắc của đường cơ',
    displayPrice: '360000.00',
    coverUrl: siteImage('artworks/dau-vat.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-04', slug: 'xuong-bui-thi-lan', name: 'Không gian Di sản trẻ Bùi Thị Lan' },
    batches: [{ batchCode: 'DH-2026-004', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-10',
    workshopId: 'ws-02',
    slug: 'hai-ba-trung',
    title: 'Hai Bà Trưng',
    theme: 'Lịch sử & Anh hùng',
    story:
      'Khắc họa khí phách oai hùng của Hai Bà Trưng cưỡi voi ra trận phất cờ khởi nghĩa, thể hiện niềm tự hào dân tộc trong dòng tranh lịch sử Đông Hồ.',
    paperType: 'Giấy điệp ánh trai loại đặc biệt',
    technique: 'In chồng 5 bản màu thủ công, nhấn vàng hòe ở giáp trụ',
    displayPrice: '450000.00',
    coverUrl: siteImage('artworks/hai-ba-trung.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-02', slug: 'xuong-nguyen-huu', name: 'Nhà lưu giữ mộc bản Nguyễn Hữu' },
    batches: [{ batchCode: 'DH-2026-003', status: 'COMPLETED', completedAt: nowIso }],
  },
  {
    id: 'art-11',
    workshopId: 'ws-03',
    slug: 'muc-dong-doc-sach',
    title: 'Mục đồng đọc sách',
    theme: 'Sinh hoạt dân gian',
    story:
      'Chú bé chăn trâu dưới tán liễu rủ tay cầm cuốn sách, treo sách lên sừng trâu miệt mài học chữ — tôn vinh truyền thống hiếu học và chí tiến thủ của người Việt.',
    paperType: 'Giấy điệp 2 nước thủ công',
    technique: 'In chồng 4 lớp, nền vàng hoa hòe tươi sáng',
    displayPrice: '350000.00',
    coverUrl: siteImage('artworks/muc-dong-doc-sach.webp'),
    status: 'PUBLISHED',
    createdAt: nowIso,
    updatedAt: nowIso,
    workshop: { id: 'ws-03', slug: 'xuong-tran-dinh', name: 'Xưởng Giấy Điệp & Bản In Trần Đình' },
    batches: [{ batchCode: 'DH-2026-002', status: 'COMPLETED', completedAt: nowIso }],
  },
]

export interface ShowcaseNewsExtra {
  category: string
  readTimeMinutes: number
  coverUrl: string
  excerpt: string
  tags: string[]
}

export const NEWS_EXTRA_BY_SLUG: Record<string, ShowcaseNewsExtra> = {
  'trien-lam-tranh-tet-dong-ho-2026': {
    category: 'Sự kiện làng nghề',
    readTimeMinutes: 4,
    coverUrl: siteImage('craft/workshop-courtyard.webp'),
    excerpt:
      'Hơn 60 bản in cổ trên giấy điệp và 12 bộ ván khắc gỗ thị quý hiếm được giới thiệu cùng mã QR truy xuất từng công đoạn làm tranh.',
    tags: ['Triển lãm', 'Mộc bản gỗ thị', 'Song Hồ'],
  },
  'so-hoa-nhat-ky-lo-in-qr': {
    category: 'Chuyển đổi số di sản',
    readTimeMinutes: 3,
    coverUrl: siteImage('craft/step-diep-paper.webp'),
    excerpt:
      'Từ mùa tranh năm nay, mỗi lô in tại 4 xưởng được xác minh đều đính kèm nhật ký 5 công đoạn kèm ảnh thực tế giúp du khách phân biệt tranh in tay truyền thống.',
    tags: ['Truy xuất QR', 'Nhật ký lô in', 'Chống hàng giả'],
  },
  'lop-truyen-nghe-khac-van-go-thi': {
    category: 'Bảo tồn di sản',
    readTimeMinutes: 5,
    coverUrl: siteImage('craft/step-woodblock.webp'),
    excerpt:
      'Các nghệ nhân cao niên dòng họ Nguyễn Đăng và Nguyễn Hữu trực tiếp hướng dẫn kỹ thuật đục nét âm bản, nấu hoa hòe và ủ tro lá tre.',
    tags: ['Truyền nghề', 'Khắc gỗ thị', 'Ngũ sắc tự nhiên'],
  },
  'bi-quyet-quet-diep-anh-trai-tren-giay-do': {
    category: 'Kỹ nghệ & Chất liệu',
    readTimeMinutes: 4,
    coverUrl: siteImage('craft/step-drying.webp'),
    excerpt:
      'Vỏ sò điệp biển phơi sương, nghiền mịn hòa hồ gạo nếp loãng là linh hồn tạo nên độ óng ánh và nét xước tự nhiên chỉ có ở tranh Đông Hồ.',
    tags: ['Giấy điệp', 'Chổi lá thông', 'Chất liệu truyền thống'],
  },
  'ky-thuat-in-chong-nam-ban-mau-tu-nhien': {
    category: 'Kỹ nghệ & Chất liệu',
    readTimeMinutes: 5,
    coverUrl: siteImage('craft/step-pigments-printing.webp'),
    excerpt:
      'Mỗi sắc màu trên bức tranh Đông Hồ là một lần dập ván riêng biệt trên thảm màu xơ mướp, đòi hỏi nghệ nhân căn chuẩn từng milimét.',
    tags: ['Ngũ sắc', 'In chồng bản', 'Thủ công mỹ nghệ'],
  },
  'tich-truyen-dam-cuoi-chuot-va-tieng-cuoi-dan-gian': {
    category: 'Bảo tồn di sản',
    readTimeMinutes: 4,
    coverUrl: siteImage('artworks/dam-cuoi-chuot.webp'),
    excerpt:
      'Đoàn chuột rước dâu thổi kèn, khiêng kiệu nhưng vẫn phải cống lễ mèo lớn là lát cắt hóm hỉnh về thói quen lễ lạt chốn làng xã xưa.',
    tags: ['Đám cưới chuột', 'Tích truyện', 'Mỹ thuật dân gian'],
  },
}

export const SHOWCASE_NEWS: NewsPost[] = [
  {
    id: 'news-01',
    slug: 'trien-lam-tranh-tet-dong-ho-2026',
    title: 'Khai mạc không gian trưng bày mộc bản Đông Hồ đón xuân tại Song Hồ',
    body: [
      'Sáng ngày 18/11, Ban Quản lý Làng nghề Tranh dân gian Đông Hồ phối hợp cùng bốn hộ nghệ nhân tiêu biểu tại khu phố Đông Khê, xã Song Hồ (Thuận Thành, Bắc Ninh) đã chính thức mở cửa không gian trưng bày chuyên đề đón xuân 2026.',
      'Điểm nhấn của mùa trưng bày năm nay là 12 bộ ván khắc gỗ thị hàng chục năm tuổi được sắp xếp theo từng lớp màu từ ván nét mực đen đến ván đỏ son, vàng hoa hòe, chàm và lục lá — giúp người xem hình dung trọn vẹn kỹ thuật chồng bản thủ công.',
      'Khách tham quan có thể quét trực tiếp mã QR đặt cạnh mỗi khung tranh để xem nhật ký lô in, nguồn gốc giấy dó quét điệp, tên nghệ nhân đứng bản và gửi yêu cầu đặt in sỉ trực tiếp tới xưởng.',
    ].join('\n\n'),
    isPublished: true,
    publishedAt: '2026-11-18T09:00:00+07:00',
    createdAt: '2026-11-18T09:00:00+07:00',
    author: { id: 'admin-01', fullName: 'Ban Quản lý Làng nghề Đông Hồ' },
  },
  {
    id: 'news-02',
    slug: 'so-hoa-nhat-ky-lo-in-qr',
    title: 'Ứng dụng mã QR truy xuất nguồn gốc theo lô in cho các hộ nghệ nhân',
    body: [
      'Thay vì chỉ dán tem nhận diện chung, hệ thống vCraft Đông Hồ số hóa nhật ký cho từng mẻ in thực tế: từ khâu chọn lại bộ ván khắc gỗ thị cổ, nghiền vỏ sò điệp trộn hồ gạo nếp, nấu sắc liệu tự nhiên đến lúc hong tranh dưới nắng nhẹ.',
      'Mỗi mã lô như DH-2026-001 hay DH-2026-004 đều được gắn công khai trên tem giấy điệp ở góc tranh. Người sưu tầm, trường học hoặc doanh nghiệp đặt quà tặng chỉ cần quét mã hoặc nhập mã trên cổng truy xuất là kiểm tra được ngày hoàn thiện và xưởng chế tác.',
      'Việc minh bạch hóa nguồn gốc giúp bảo vệ giá trị lao động thủ công của các hộ nghệ nhân chân chính tại Song Hồ trước tình trạng tranh in công nghiệp giả danh.',
    ].join('\n\n'),
    isPublished: true,
    publishedAt: '2026-11-10T14:30:00+07:00',
    createdAt: '2026-11-10T14:30:00+07:00',
    author: { id: 'admin-01', fullName: 'Ban Quản lý Làng nghề Đông Hồ' },
  },
  {
    id: 'news-03',
    slug: 'lop-truyen-nghe-khac-van-go-thi',
    title: 'Lớp truyền nghề khắc ván gỗ thị & pha màu thảo mộc dành cho thế hệ trẻ',
    body: [
      'Trong hai tuần cuối tuần vừa qua, hơn 25 học viên trẻ gồm con em trong làng và sinh viên mỹ thuật đã tham gia lớp thực hành tại sân gạch Xưởng dòng họ Nguyễn Đăng.',
      'Học viên được làm quen từ khâu bào phẳng thớ gỗ thị lâu năm, can mẫu tích cổ lên mặt gỗ và cầm mũi đục thép nhỏ tỉa từng nét râu chuột, vảy cá chép sao cho nét khắc sắc nhưng không gãy thớ.',
      'Bên cạnh kỹ thuật khắc bản, phần pha ngũ sắc tự nhiên — nghiền sỏi son, chắt nước nụ hoa hòe và ủ tro lá tre lấy mực đen — nhận được sự quan tâm đặc biệt bởi quy trình hoàn toàn không dùng hóa chất tổng hợp.',
    ].join('\n\n'),
    isPublished: true,
    publishedAt: '2026-11-02T08:15:00+07:00',
    createdAt: '2026-11-02T08:15:00+07:00',
    author: { id: 'admin-01', fullName: 'Ban Quản lý Làng nghề Đông Hồ' },
  },
  {
    id: 'news-04',
    slug: 'bi-quyet-quet-diep-anh-trai-tren-giay-do',
    title: 'Bí quyết quét điệp bằng chổi lá thông tạo nền ánh trai bền màu hàng trăm năm',
    body: [
      'Nếu giấy dó mang lại độ dai bền hàng trăm năm thì lớp bột điệp chính là chất liệu khiến tranh Đông Hồ phát sáng dịu dàng dưới ánh đèn hay ánh nắng ban mai.',
      'Nghệ nhân tại Xưởng Trần Đình cho biết bột điệp sau khi nghiền từ vỏ điệp biển phải được trộn cùng hồ nếp nấu vừa độ sánh; quá đặc sẽ làm bết thớ giấy, quá loãng lại không giữ được ánh trai.',
      'Đặc biệt, cây chổi dùng để quét là chổi lá thông bó tay để tạo những đường gân chải mảnh đều khắp mặt tờ giấy dó trước khi đem phơi râm trên giàn tre.',
    ].join('\n\n'),
    isPublished: true,
    publishedAt: '2026-10-24T10:00:00+07:00',
    createdAt: '2026-10-24T10:00:00+07:00',
    author: { id: 'ws-03', fullName: 'Nghệ nhân Trần Đình Thọ' },
  },
  {
    id: 'news-05',
    slug: 'ky-thuat-in-chong-nam-ban-mau-tu-nhien',
    title: 'Hành trình một bản in ngũ sắc: Từ nụ hoa hòe, sỏi son đến màu chàm cổ',
    body: [
      'Khác với tranh vẽ cọ tự do, tranh khắc gỗ Đông Hồ hoàn toàn dựa trên nguyên lý dập từng lớp màu theo thứ tự sáng trước — tối sau hoặc mảng trước — nét sau tùy từng dòng tranh.',
      'Thợ in đặt tờ giấy điệp đã làm phẳng lên tập lá khoai hoặc giấy lót có độ đàn hồi, thấm màu từ bìa chấm bằng xơ mướp rồi dập từng ván khắc.',
      'Chỉ cần lệch tay một chút giữa ván vàng hoa hòe và ván mực nét rơm nếp, biểu cảm nhân vật trong "Đám cưới chuột" hay "Lợn đàn" sẽ mất đi cái thần hóm hỉnh vốn có.',
    ].join('\n\n'),
    isPublished: true,
    publishedAt: '2026-10-15T15:20:00+07:00',
    createdAt: '2026-10-15T15:20:00+07:00',
    author: { id: 'ws-02', fullName: 'Nghệ nhân Nguyễn Hữu Quả' },
  },
  {
    id: 'news-06',
    slug: 'tich-truyen-dam-cuoi-chuot-va-tieng-cuoi-dan-gian',
    title: 'Đọc vị tích truyện “Đám cưới chuột” dưới góc nhìn mỹ thuật & châm biếm dân gian',
    body: [
      'Trong kho tàng hơn một trăm mẫu tranh Đông Hồ cổ, "Đám cưới chuột" luôn giữ vị trí đặc biệt nhờ bố cục hai tầng kể chuyện cực kỳ chặt chẽ và sinh động.',
      'Ở tầng trên, chuột đi đầu mang chim, mang cá dâng lên chú mèo ngồi chễm chệ; tầng dưới là kiệu hoa, lọng vàng, kèn trống rộn ràng. Bức tranh vừa mang nụ cười dí dỏm vừa phản chiếu tinh thần tự trào sâu sắc của người dân đồng bằng Bắc Bộ.',
      'Ngày nay, bản in "Đám cưới chuột" khổ 37 × 26 cm thường được các gia đình, kiến trúc sư và đơn vị văn hóa lựa chọn làm quà tặng trưng bày bởi màu sắc rực rỡ mà câu chuyện dễ đồng cảm.',
    ].join('\n\n'),
    isPublished: true,
    publishedAt: '2026-10-06T09:45:00+07:00',
    createdAt: '2026-10-06T09:45:00+07:00',
    author: { id: 'admin-01', fullName: 'Ban Quản lý Làng nghề Đông Hồ' },
  },
]
