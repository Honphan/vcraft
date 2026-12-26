/**
 * Xưởng mẫu cho seed.ts. Nội dung nằm trong data/workshops-v2.json: thêm hoặc sửa xưởng ở đó.
 *
 * Người và xưởng ở đây là HƯ CẤU: ngoài đời làng Đông Hồ chỉ còn khoảng ba gia đình làm tranh,
 * nên không gán chuyện bịa cho nghệ nhân có thật. Chi tiết nghề (giấy điệp, màu, thứ tự in...)
 * lấy từ báo Nhân Dân, Văn Hóa, VietnamNews.
 *
 * Ảnh chỉ để minh họa. Phần lớn là link tới báo và trang du lịch (tên miền phải có trong
 * frontend/security-headers.conf), bản quyền thuộc nơi ghi ở
 * `credit` và `source`: xin phép trước khi dùng ngoài phạm vi học tập. Không dùng ảnh mà nguồn
 * ghi tên nghệ nhân thật. Ảnh `/images/...` nằm trong frontend/public, giấy phép ở
 * frontend/public/images/nguon-anh.txt.
 */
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
  /** Tranh của xưởng trưng bày: không mở bán vì không ai xử lý đơn. Bốn xưởng đầu khai trong seed.ts */
  artworks?: SeedArtwork[];
}

/** Giữ thứ tự bốn xưởng đầu: SEED_ARTWORKS trong seed.ts trỏ tới chúng theo vị trí. */
export const SEED_WORKSHOPS: SeedWorkshop[] = workshops;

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
