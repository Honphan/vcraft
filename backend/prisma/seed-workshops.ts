/**
 * Xưởng mẫu cho seed.ts. Nội dung nằm trong data/workshops-v2.json: thêm hoặc sửa xưởng ở đó.
 *
 * Người và xưởng ở đây là HƯ CẤU: ngoài đời làng Đông Hồ chỉ còn khoảng ba gia đình làm tranh,
 * nên không gán chuyện bịa cho nghệ nhân có thật. Chi tiết nghề (giấy điệp, màu, thứ tự in...)
 * lấy từ báo Nhân Dân, Văn Hóa, VietnamNews.
 *
 * Ảnh nằm trên Cloudinary, thư mục vcraft/seed, chỉ để minh họa. `credit` và `source` là nơi lấy
 * ảnh. Phần lớn là ảnh báo và trang du lịch, bản quyền thuộc nơi đăng: xin phép trước khi dùng ngoài
 * phạm vi học tập. Không dùng ảnh mà nguồn ghi tên nghệ nhân thật.
 */
import { StepKind } from '../src/generated/prisma/enums.js';
import workshops from './data/workshops-v2.json' with { type: 'json' };

/** Ảnh mẫu trên Cloudinary, thư mục vcraft. DB chỉ lưu URL. */
export const SITE_IMAGES_URL =
  'https://res.cloudinary.com/dq5jpjdgu/image/upload/v1/vcraft/';

export interface SeedArtwork {
  slug: string;
  title: string;
  theme: string;
  story: string;
  paperType: string;
  technique: string;
  displayPrice: number;
  coverUrl: string;
  batchCode?: string;
  /** Ảnh xem thêm trong album, đứng sau ảnh bìa */
  images?: SeedImage[];
}

export interface SeedImage {
  url: string;
  alt: string;
}

interface SeedWorkshop {
  slug: string;
  name: string;
  fullName: string;
  email: string;
  /** Chỉ để trưng bày: trên tên miền thật không ai đăng nhập được */
  displayOnly: boolean;
  /** Các đoạn cách nhau bằng một dòng trống */
  story: string;
  /** Ảnh đầu là ảnh bìa */
  images: { url: string; alt: string; credit: string; source: string }[];
  address: string;
  latitude: number;
  longitude: number;
  visitingEnabled: boolean;
  visitingHours: string | null;
  /** Xưởng `displayOnly` không mở bán vì không ai xử lý đơn. 11 tranh đầu của bốn xưởng đầu nằm trong seed.ts */
  artworks: SeedArtwork[];
}

/** Giữ thứ tự bốn xưởng đầu: SEED_ARTWORKS trong seed.ts trỏ tới chúng theo vị trí. */
export const SEED_WORKSHOPS: SeedWorkshop[] = workshops;

const craft = (name: string, alt: string): SeedImage => ({
  url: `${SITE_IMAGES_URL}seed/craft/${name}.webp`,
  alt,
});

/** Ảnh ván khắc cho các tranh khai trong seed.ts, tra theo slug. */
export const WOODBLOCK_IMAGES: Record<string, SeedImage[]> = {
  'dam-cuoi-chuot': [
    craft('van-dam-cuoi-chuot', 'Bốn ván khắc in tranh Đám cưới chuột: vàng, đỏ, xanh và nét đen'),
    craft('dung-cu-in', 'Ván nét, bìa màu, chổi và xơ mướp dùng để in Đám cưới chuột'),
  ],
  'lon-dan-am-duong': [
    craft('van-lon-dan', 'Năm ván khắc màu và tờ tranh Lợn đàn in ra từ đó'),
  ],
  'vinh-hoa': [craft('in-vinh-hoa', 'Thợ in chồng màu tranh Vinh Hoa, bên các bát màu')],
  'danh-ghen': [craft('van-danh-ghen', 'Ván khắc nét của tranh Đánh ghen')],
  'dau-vat': [craft('van-dau-vat', 'Bộ ván khắc màu và ván nét của tranh Đấu vật')],
};

/** Ảnh minh họa cho nhật ký lô mẫu. Các lô lần lượt dùng từng ảnh trong danh sách. */
export const STEP_IMAGES: Partial<Record<StepKind, SeedImage[]>> = {
  [StepKind.PAPER_COATING]: [
    craft('quet-diep', 'Quét hồ điệp lên giấy dó bằng chổi lá thông (ảnh minh họa)'),
    craft('gia-vo-diep', 'Giã vỏ điệp thành bột (ảnh minh họa)'),
    craft('quet-ho-diep', 'Phủ điệp từng tờ giấy ngoài sân (ảnh minh họa)'),
  ],
  [StepKind.COLOR_PREPARATION]: [
    craft('pha-mau', 'Pha màu trong chum, bên các bát màu tự nhiên (ảnh minh họa)'),
  ],
  [StepKind.PRINTING]: [
    craft('in-chong-ban', 'Thợ in chồng từng lớp màu (ảnh minh họa)'),
  ],
  [StepKind.DRYING]: [
    craft('phoi-tranh', 'Tranh phơi trên sào tre (ảnh minh họa)'),
    craft('phoi-le-tri', 'Tranh Lễ Trí in dở, hong khô trước khi in nét đen (ảnh minh họa: RG72, CC BY-SA 4.0)'),
  ],
  [StepKind.FINISHING]: [
    craft('kiem-tra', 'Hai người xem lại nét trên tờ tranh dài (ảnh minh họa)'),
  ],
};

/** Câu giới thiệu của các bản seed cũ, để nhận ra xưởng chưa tự sửa câu chuyện. */
export const OLD_STORIES: Record<string, string[]> = {
  'xuong-tranh-nguyen-van-a': [
    'Gia đình bốn đời giữ nghề in tranh khắc gỗ dân gian Đông Hồ.',
    'Gia đình bốn đời giữ nghề in tranh khắc gỗ dân gian Đông Hồ, lưu giữ hàng trăm bản khắc cổ.',
  ],
  'xuong-tranh-tran-thi-b': [
    'Chuyên tranh chúc tụng ngày Tết, giấy dó quét điệp làm thủ công.',
    'Chuyên tranh chúc tụng ngày Tết, giấy dó quét điệp làm thủ công và dòng tranh sinh hoạt làng quê.',
  ],
  'xuong-giay-diep-tran-dinh': [
    'Chuyên sản xuất giấy điệp ánh trai thượng hạng, pha chế màu khoáng – thảo mộc và in tranh khổ dài.',
  ],
  'khong-gian-di-san-bui-thi-lan': [
    'Kết nối thế hệ trẻ với tranh dân gian qua trải nghiệm in mộc bản cuối tuần và số hóa nhật ký từng lô tranh.',
  ],
};
