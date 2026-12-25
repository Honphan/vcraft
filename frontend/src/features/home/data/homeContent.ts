import { siteImage } from '@/lib/siteImage'

export const MARQUEE_PHRASES = [
  'Đám cưới chuột',
  'Lý ngư vọng nguyệt',
  'Lợn đàn âm dương',
  'Gà Đại Cát',
  'Giấy dó quét điệp',
  'Ván khắc gỗ thị',
  'Ngũ sắc tự nhiên',
  'Truy xuất QR lô in',
]

export const VILLAGE_TIMELINE = [
  {
    era: 'Thế kỷ XVI',
    title: 'Khởi nguồn bên bờ sông Đuống',
    desc: 'Làng Đông Hồ (xã Song Hồ, Thuận Thành, Bắc Ninh) hình thành nghề in tranh khắc gỗ gắn liền với những phiên chợ tranh tháng Chạp rộn ràng khắp vùng Kinh Bắc.',
  },
  {
    era: 'Chất tranh riêng',
    title: 'Giấy dó quét điệp & sắc liệu tự nhiên',
    desc: 'Vỏ sò điệp biển nghiền mịn trộn hồ gạo nếp, quét bằng chổi lá thông tạo mặt giấy ánh trai lấp lánh — thứ chất liệu không nơi nào có được.',
  },
  {
    era: 'Mộc bản truyền đời',
    title: 'Một bộ ván khắc gìn giữ qua nhiều thế hệ',
    desc: 'Ván nét khắc từ gỗ thị, gỗ mỏ dẻo thớ có thể tái sử dụng suốt hàng chục năm giữa các lô in; mỗi sắc màu là một bản ván in chồng thủ công.',
  },
  {
    era: 'Di sản số hôm nay',
    title: 'Nhật ký lô in QR & đặt in trực tiếp nghệ nhân',
    desc: 'Mỗi lô tranh xuất xưởng trên vCraft mang mã QR công khai ghi lại ảnh chụp 5 công đoạn, kết nối thẳng khách hàng tới các hộ nghệ nhân được xác minh.',
  },
]

export const HOME_THEME_TABS = [
  'Tất cả',
  'Chúc tụng',
  'Sinh hoạt dân gian',
  'Châm biếm & Phê phán',
  'Lịch sử & Anh hùng',
  'Thờ cúng & Nghi lễ',
] as const

export const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Chọn & tu bổ bộ ván khắc gỗ thị',
    subtitle: 'Bản khắc có thể tái sử dụng nhiều lô in',
    desc: 'Nghệ nhân chọn đúng bộ 4–5 ván khắc (1 ván nét, 3–4 ván màu), vệ sinh bụi mực cũ và kiểm tra từng nét khắc mảnh trước khi đưa lên bàn in.',
    img: siteImage('craft/step-woodblock.webp'),
    caption: 'Nghệ nhân kiểm tra và tu bổ nét đục trên ván gỗ thị trước mùa in mới.',
  },
  {
    num: '02',
    title: 'Nghiền vỏ sò điệp & quét lên giấy dó',
    subtitle: 'Tạo nền giấy điệp ánh trai đặc trưng',
    desc: 'Bột vỏ điệp biển hòa hồ gạo nếp nấu loãng, chải đều bằng chổi lá thông lên từng tờ giấy dó thủ công giúp tranh bền màu và ánh lên dưới ánh sáng.',
    img: siteImage('craft/step-diep-paper.webp'),
    caption: 'Đường chổi lá thông trải lớp hồ điệp lấp lánh trên mặt giấy dó.',
  },
  {
    num: '03',
    title: 'Ủ & pha chế ngũ sắc từ tự nhiên',
    subtitle: 'Không hóa chất công nghiệp',
    desc: 'Đỏ từ sỏi son đồi Thiên Thai, vàng từ nụ hoa hòe, xanh từ lá chàm, đen từ than lá tre ủ kỹ trong chum sành và trắng óng từ bột điệp.',
    img: siteImage('craft/step-pigments-printing.webp'),
    caption: 'Các bát màu khoáng – thảo mộc đặt cạnh ván khắc mộc bản tại xưởng.',
  },
  {
    num: '04',
    title: 'In chồng nhiều lớp & ép tay bằng xơ mướp',
    subtitle: 'Mỗi màu một bản ván riêng, ván nét đen sau cùng',
    desc: 'Từng lượt màu được dập lên bìa chấm màu rồi úp giấy, xoa đều tay bằng xơ mướp khô; chờ se mặt giữa các lượt để đường nét sắc gọn không lem.',
    img: siteImage('artworks/dam-cuoi-chuot.webp'),
    caption: 'Bản in Đám cưới chuột hoàn thiện sau 5 lượt chồng bản khắc thủ công.',
  },
  {
    num: '05',
    title: 'Hong nắng giàn tre & gắn mã QR lô in',
    subtitle: 'Truy xuất công khai tại /trace/:batchCode',
    desc: 'Tranh hong gió nhẹ trên giàn tre sân gạch đến khi phẳng đều, nghệ nhân nghiệm thu số lượng đạt chuẩn, đóng dấu triện và công bố mã QR lô in.',
    img: siteImage('craft/step-drying.webp'),
    caption: 'Giàn tre phơi giấy điệp và tranh mới in trong nắng sớm sân gạch Song Hồ.',
  },
]

export const NGU_SAC_PIGMENTS = [
  {
    id: 'den',
    name: 'Sắc Đen',
    hexLabel: '#1B1716',
    cssVar: 'var(--pigment-den)',
    source: 'Than lá tre & rơm nếp ủ chum',
    story:
      'Lá tre khô đốt thành tro mịn rồi ủ nhiều tháng cùng hồ nếp tạo nên thứ mực đen sâu, mịn và bám chặt thớ giấy dó, dùng cho ván nét hoàn thiện sau cùng.',
    textLight: true,
    isDiep: false,
  },
  {
    id: 'vang',
    name: 'Sắc Vàng',
    hexLabel: '#E0A838',
    cssVar: 'var(--pigment-vang)',
    source: 'Nụ hoa hòe & quả dành dành',
    story:
      'Nụ hoa hòe phơi khô đem đun kỹ chắt lấy nước vàng óng dịu mắt — sắc màu chủ đạo trong các bức Gà Đại Cát, Lợn đàn và vầng trăng Lý ngư vọng nguyệt.',
    textLight: false,
    isDiep: false,
  },
  {
    id: 'do',
    name: 'Sắc Đỏ',
    hexLabel: '#A2352B',
    cssVar: 'var(--pigment-do)',
    source: 'Gỗ vang & sỏi son đồi Thiên Thai',
    story:
      'Đá sỏi son đỏ trên đồi được nghiền nhỏ lắng lọc nhiều lần cho sắc đỏ trầm ấm như sơn mài, bền bỉ hàng chục năm mà không gắt chói như phẩm màu hóa học.',
    textLight: true,
    isDiep: false,
  },
  {
    id: 'xanh',
    name: 'Sắc Xanh',
    hexLabel: '#27483E',
    cssVar: 'var(--pigment-xanh)',
    source: 'Lá chàm & gỉ đồng tự nhiên',
    story:
      'Màu xanh chàm thẫm chưng từ lá chàm tươi kết hợp sắc vàng hoa hòe tạo nên chiều sâu sông nước, tàu lá ráy và bộ lông đuôi uy nghi trên tranh.',
    textLight: true,
    isDiep: false,
  },
  {
    id: 'trang',
    name: 'Trắng Điệp',
    hexLabel: '#F4EFE6',
    cssVar: 'var(--pigment-trang)',
    source: 'Vỏ sò điệp biển nghiền mịn',
    story:
      'Vỏ sò điệp giã nhuyễn hòa hồ nếp tạo sắc trắng ngà ánh xà cừ tự nhiên — vừa làm nền giấy điệp đặc sản, vừa là sắc trắng điểm sáng trong từng chi tiết tranh.',
    textLight: false,
    isDiep: true,
  },
] as const
