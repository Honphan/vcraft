import type { Artwork } from '@/types/api'
import { siteImage } from '@/lib/siteImage'

export interface ArchivalArtworkMeta {
  era: string
  hanNom: string
  dimensions: string
  aspectRatio: 'landscape' | 'portrait'
  woodblockCount: number
  coverAlt?: string
}

/** Tư liệu biên soạn cho các mẫu tranh cổ quen thuộc, tra theo slug. Tranh khác không có mục này. */
export const ARCHIVAL_META: Record<string, ArchivalArtworkMeta> = {
  'dam-cuoi-chuot': {
    era: 'Thế kỷ XVII',
    hanNom: '鼠婚圖',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 5,
    coverAlt: 'Tranh dân gian Đông Hồ Đám cưới chuột với đoàn chuột rước dâu và con mèo phía trước',
  },
  'lon-dan-am-duong': {
    era: 'Thế kỷ XVIII',
    hanNom: '陰陽豬',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 4,
    coverAlt: 'Tranh dân gian Đông Hồ Lợn đàn với họa tiết xoáy âm dương trên thân',
  },
  'ga-dai-cat': {
    era: 'Thế kỷ XVIII',
    hanNom: '大吉圖',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 5,
    coverAlt: 'Tranh dân gian Đông Hồ Gà Đại Cát với hình gà trống oai vệ và chữ Đại Cát',
  },
  'ga-dan': {
    era: 'Thế kỷ XVIII',
    hanNom: '母子雞',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 4,
    coverAlt: 'Tranh dân gian Đông Hồ Gà đàn với gà mái và các chú gà con quây quần',
  },
  'ly-ngu-vong-nguyet': {
    era: 'Thế kỷ XVII',
    hanNom: '鯉魚望月',
    dimensions: '28 × 52 cm',
    aspectRatio: 'portrait',
    woodblockCount: 5,
    coverAlt: 'Tranh dân gian Đông Hồ Lý ngư vọng nguyệt với hình cá chép trông trăng',
  },
  'hung-dua': {
    era: 'Thế kỷ XIX',
    hanNom: '採椰圖',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 4,
    coverAlt: 'Tranh dân gian Đông Hồ Hứng dừa mô tả gia đình hái dừa dưới nắng hè',
  },
  'vinh-hoa': {
    era: 'Thế kỷ XVIII',
    hanNom: '榮華圖',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 5,
    coverAlt: 'Tranh dân gian Đông Hồ Vinh Hoa vẽ em bé ôm gà trống',
  },
  'danh-ghen': {
    era: 'Thế kỷ XIX',
    hanNom: '妒忌圖',
    dimensions: '37 × 26 cm',
    aspectRatio: 'portrait',
    woodblockCount: 4,
    coverAlt: 'Tranh dân gian Đông Hồ Đánh ghen mang tính châm biếm xã hội',
  },
  'dau-vat': {
    era: 'Thế kỷ XVIII',
    hanNom: '角力圖',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 4,
    coverAlt: 'Tranh dân gian Đông Hồ Đấu vật mô tả các đô vật trên sới hội xuân',
  },
  'hai-ba-trung': {
    era: 'Thế kỷ XIX',
    hanNom: '二徵夫人',
    dimensions: '37 × 26 cm',
    aspectRatio: 'landscape',
    woodblockCount: 5,
    coverAlt: 'Tranh dân gian Đông Hồ Hai Bà Trưng cưỡi voi ra trận',
  },
  'muc-dong-doc-sach': {
    era: 'Thế kỷ XVIII',
    hanNom: '牧童讀書',
    dimensions: '26 × 37 cm',
    aspectRatio: 'portrait',
    woodblockCount: 4,
    coverAlt: 'Tranh dân gian Đông Hồ Mục đồng đọc sách với cậu bé chăn trâu chăm học dưới tán liễu',
  },
}

export function getArtworkSizeClassLabel(artwork: Pick<Artwork, 'slug'>): string | null {
  const meta = ARCHIVAL_META[artwork.slug]
  if (!meta) return null
  if (meta.dimensions.includes('52')) return 'Khổ dài'
  if (meta.aspectRatio === 'portrait') return 'Khổ đứng'
  return 'Khổ nhỡ'
}

export interface NewsExtra {
  category: string
  readTimeMinutes: number
  coverUrl: string
  excerpt: string
  tags: string[]
}

/** Ảnh bìa, chuyên mục và từ khóa biên soạn riêng cho một số bài tin, tra theo slug. */
export const NEWS_EXTRA_BY_SLUG: Record<string, NewsExtra> = {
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
