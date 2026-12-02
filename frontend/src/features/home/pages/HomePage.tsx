import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  MapPin,
  QrCode,
  Search,
  Send,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  NEWS_EXTRA_BY_SLUG,
  SHOWCASE_ARTWORKS,
  SHOWCASE_NEWS,
  SHOWCASE_WORKSHOPS,
  getArtworkCoverUrl,
} from '@/data/dongHoShowcase'
import { ArtworkCard } from '@/features/artworks/components/ArtworkCard'
import { useArtworks } from '@/features/artworks/hooks'
import { useNewsList } from '@/features/news/hooks'
import { useWorkshops } from '@/features/workshops/hooks'
import { formatDate } from '@/lib/format'

const MARQUEE_PHRASES = [
  'Đám cưới chuột',
  'Lý ngư vọng nguyệt',
  'Lợn đàn âm dương',
  'Gà Đại Cát',
  'Giấy dó quét điệp',
  'Ván khắc gỗ thị',
  'Ngũ sắc tự nhiên',
  'Truy xuất QR lô in',
]

const VILLAGE_TIMELINE = [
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

const THEME_TABS = [
  'Tất cả',
  'Chúc tụng',
  'Sinh hoạt dân gian',
  'Châm biếm & Phê phán',
  'Lịch sử & Anh hùng',
  'Thờ cúng & Nghi lễ',
] as const

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Chọn & tu bổ bộ ván khắc gỗ thị',
    subtitle: 'Bản khắc có thể tái sử dụng nhiều lô in',
    desc: 'Nghệ nhân chọn đúng bộ 4–5 ván khắc (1 ván nét, 3–4 ván màu), vệ sinh bụi mực cũ và kiểm tra từng nét khắc mảnh trước khi đưa lên bàn in.',
    img: '/images/craft/step-woodblock.jpg',
    caption: 'Nghệ nhân kiểm tra và tu bổ nét đục trên ván gỗ thị trước mùa in mới.',
  },
  {
    num: '02',
    title: 'Nghiền vỏ sò điệp & quét lên giấy dó',
    subtitle: 'Tạo nền giấy điệp ánh trai đặc trưng',
    desc: 'Bột vỏ điệp biển hòa hồ gạo nếp nấu loãng, chải đều bằng chổi lá thông lên từng tờ giấy dó thủ công giúp tranh bền màu và ánh lên dưới ánh sáng.',
    img: '/images/craft/step-diep-paper.jpg',
    caption: 'Đường chổi lá thông trải lớp hồ điệp lấp lánh trên mặt giấy dó.',
  },
  {
    num: '03',
    title: 'Ủ & pha chế ngũ sắc từ tự nhiên',
    subtitle: 'Không hóa chất công nghiệp',
    desc: 'Đỏ từ sỏi son đồi Thiên Thai, vàng từ nụ hoa hòe, xanh từ lá chàm, đen từ than lá tre ủ kỹ trong chum sành và trắng óng từ bột điệp.',
    img: '/images/craft/step-pigments-printing.jpg',
    caption: 'Các bát màu khoáng – thảo mộc đặt cạnh ván khắc mộc bản tại xưởng.',
  },
  {
    num: '04',
    title: 'In chồng nhiều lớp & ép tay bằng xơ mướp',
    subtitle: 'Mỗi màu một bản ván riêng, ván nét đen sau cùng',
    desc: 'Từng lượt màu được dập lên bìa chấm màu rồi úp giấy, xoa đều tay bằng xơ mướp khô; chờ se mặt giữa các lượt để đường nét sắc gọn không lem.',
    img: '/images/artworks/dam-cuoi-chuot.jpg',
    caption: 'Bản in Đám cưới chuột hoàn thiện sau 5 lượt chồng bản khắc thủ công.',
  },
  {
    num: '05',
    title: 'Hong nắng giàn tre & gắn mã QR lô in',
    subtitle: 'Truy xuất công khai tại /trace/:batchCode',
    desc: 'Tranh hong gió nhẹ trên giàn tre sân gạch đến khi phẳng đều, nghệ nhân nghiệm thu số lượng đạt chuẩn, đóng dấu triện và công bố mã QR lô in.',
    img: '/images/craft/step-drying.jpg',
    caption: 'Giàn tre phơi giấy điệp và tranh mới in trong nắng sớm sân gạch Song Hồ.',
  },
]

const NGU_SAC_PIGMENTS = [
  {
    id: 'den',
    name: 'Sắc Đen',
    hex: '#1B1716',
    source: 'Than lá tre & rơm nếp ủ chum',
    story:
      'Lá tre khô đốt thành tro mịn rồi ủ nhiều tháng cùng hồ nếp tạo nên thứ mực đen sâu, mịn và bám chặt thớ giấy dó, dùng cho ván nét hoàn thiện sau cùng.',
    textLight: true,
    isDiep: false,
  },
  {
    id: 'vang',
    name: 'Sắc Vàng',
    hex: '#E0A838',
    source: 'Nụ hoa hòe & quả dành dành',
    story:
      'Nụ hoa hòe phơi khô đem đun kỹ chắt lấy nước vàng óng dịu mắt — sắc màu chủ đạo trong các bức Gà Đại Cát, Lợn đàn và vầng trăng Lý ngư vọng nguyệt.',
    textLight: false,
    isDiep: false,
  },
  {
    id: 'do',
    name: 'Sắc Đỏ',
    hex: '#A2352B',
    source: 'Gỗ vang & sỏi son đồi Thiên Thai',
    story:
      'Đá sỏi son đỏ trên đồi được nghiền nhỏ lắng lọc nhiều lần cho sắc đỏ trầm ấm như sơn mài, bền bỉ hàng chục năm mà không gắt chói như phẩm màu hóa học.',
    textLight: true,
    isDiep: false,
  },
  {
    id: 'xanh',
    name: 'Sắc Xanh',
    hex: '#27483E',
    source: 'Lá chàm & gỉ đồng tự nhiên',
    story:
      'Màu xanh chàm thẫm chưng từ lá chàm tươi kết hợp sắc vàng hoa hòe tạo nên chiều sâu sông nước, tàu lá ráy và bộ lông đuôi uy nghi trên tranh.',
    textLight: true,
    isDiep: false,
  },
  {
    id: 'trang',
    name: 'Trắng Điệp',
    hex: '#F4EFE6',
    source: 'Vỏ sò điệp biển nghiền mịn',
    story:
      'Vỏ sò điệp giã nhuyễn hòa hồ nếp tạo sắc trắng ngà ánh xà cừ tự nhiên — vừa làm nền giấy điệp đặc sản, vừa là sắc trắng điểm sáng trong từng chi tiết tranh.',
    textLight: false,
    isDiep: true,
  },
]

export default function HomePage() {
  const navigate = useNavigate()
  const [batchCode, setBatchCode] = React.useState('DH-2026-001')
  const [selectedTheme, setSelectedTheme] = React.useState<string>('Tất cả')
  const [activeStepIdx, setActiveStepIdx] = React.useState(0)
  const [activePigmentId, setActivePigmentId] = React.useState('do')

  const artworksQuery = useArtworks({ limit: 12 })
  const workshopsQuery = useWorkshops({ limit: 8 })
  const newsQuery = useNewsList({ limit: 6 })

  const allArtworks = React.useMemo(() => {
    const live = artworksQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_ARTWORKS
  }, [artworksQuery.data])

  const allWorkshops = React.useMemo(() => {
    const live = workshopsQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_WORKSHOPS
  }, [workshopsQuery.data])

  const allNews = React.useMemo(() => {
    const live = newsQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_NEWS
  }, [newsQuery.data])

  const heroArtwork =
    allArtworks.find((a) => a.slug === 'ga-dai-cat') ?? allArtworks[0] ?? SHOWCASE_ARTWORKS[2]
  const heroWorkshop =
    allWorkshops.find((w) => w.id === heroArtwork.workshopId) ??
    allWorkshops[0] ??
    SHOWCASE_WORKSHOPS[1]

  const filteredArtworks = React.useMemo(() => {
    const base =
      selectedTheme === 'Tất cả'
        ? allArtworks
        : allArtworks.filter((a) => a.theme === selectedTheme)
    return base.slice(0, 6)
  }, [allArtworks, selectedTheme])

  const activeStep = PROCESS_STEPS[activeStepIdx]
  const activePigment =
    NGU_SAC_PIGMENTS.find((p) => p.id === activePigmentId) ?? NGU_SAC_PIGMENTS[2]

  const handleTraceSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleaned = batchCode.trim()
    if (!cleaned) return
    navigate(`/trace/${encodeURIComponent(cleaned)}`)
  }

  return (
    <div>
      {/* 1. Monumental Arch Hero (#FAF6EE) */}
      <section id="top" className="relative overflow-hidden bg-background pt-10 pb-16 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-28">
        <div className="mx-auto grid max-w-[1400px] items-start gap-12 px-5 sm:px-10 lg:grid-cols-12 lg:gap-8">
          <div className="animate-gallery-reveal lg:col-span-7">
            <p className="editorial-eyebrow text-primary">
              Làng tranh Đông Hồ · Song Hồ, Bắc Ninh
            </p>

            <h1
              id="main-content"
              tabIndex={-1}
              className="mt-4 text-left font-[family-name:var(--font-hero)] text-[35px] font-medium not-italic leading-[1.38] tracking-normal text-foreground [text-wrap:normal] break-words sm:text-[44px] lg:text-[54px] xl:text-[60px]"
            >
              <span className="block">Hồn Việt sáng bừng</span>
              <span className="block">trên giấy điệp</span>
            </h1>

            <p className="mt-6 max-w-xl font-sans text-[17px] leading-[1.6] text-foreground/80">
              Triển lãm số kho mộc bản Đông Hồ truyền thống — nơi mỗi bản in lưu trọn tích truyện dân gian, ngũ sắc tự nhiên, vị trí xưởng nghệ nhân bên bờ sông Đuống và nhật ký lô in truy xuất công khai bằng mã QR.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-6">
              <Link
                to="/artworks"
                className="antique-btn antique-btn-primary inline-flex min-h-12 items-center gap-2 rounded-[3px] px-7 py-3.5 text-sm font-medium"
              >
                Khám phá bộ sưu tập
                <ArrowDown className="size-4" aria-hidden="true" />
              </Link>
              <a
                href="#quy-trinh"
                className="antique-link inline-flex min-h-11 items-center text-sm font-medium"
              >
                Quy trình làm tranh
              </a>
            </div>

            {/* Minimalist underline QR quick lookup */}
            <form
              onSubmit={handleTraceSubmit}
              aria-label="Tra cứu nhanh nhật ký lô in bằng mã QR"
              className="mt-10 max-w-lg"
            >
              <label
                htmlFor="hero-batch-code"
                className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"
              >
                <QrCode className="size-3.5 text-primary" aria-hidden="true" />
                Tra cứu nhanh nhật ký lô in (không cần đăng nhập)
              </label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end">
                <input
                  id="hero-batch-code"
                  name="batchCode"
                  spellCheck={false}
                  autoComplete="off"
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  placeholder="Nhập mã lô, ví dụ: DH-2026-001…"
                  className="editorial-underline flex-1 font-mono text-sm text-foreground placeholder:text-muted-foreground/75"
                />
                <Button type="submit" className="antique-btn antique-btn-secondary h-10 rounded-[3px] px-5">
                  <Search className="size-3.5" aria-hidden="true" />
                  Truy xuất lô
                </Button>
              </div>
            </form>

            <dl className="mt-12 grid grid-cols-3 gap-6 border-t border-border pt-7">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Năm lịch sử</dt>
                <dd className="mt-1 font-serif text-2xl font-bold text-primary tabular-nums sm:text-3xl">
                  500+
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Màu tự nhiên</dt>
                <dd className="mt-1 font-serif text-2xl font-bold text-primary tabular-nums sm:text-3xl">
                  100%
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Di sản phi vật thể</dt>
                <dd className="mt-1 font-serif text-2xl font-bold text-primary sm:text-3xl">
                  Quốc gia
                </dd>
              </div>
            </dl>
          </div>

          {/* Right Column: Temple-gate arched frame */}
          <div className="relative flex justify-center lg:col-span-5 lg:mt-4 lg:justify-end">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -right-6 select-none font-serif text-[16rem] font-bold leading-none text-foreground/[0.035] sm:text-[21rem]"
            >
              Hồ
            </span>

            <div className="relative w-full max-w-[420px]">
              <div className="arch-frame relative h-[430px] w-full overflow-hidden border border-border bg-card p-4 sm:h-[510px] lg:h-[550px]">
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-t-full rounded-b-md bg-muted/70 p-3">
                  <img
                    src={getArtworkCoverUrl(heroArtwork)}
                    alt={heroArtwork.title}
                    width={1200}
                    height={1642}
                    fetchPriority="high"
                    className="h-full w-full rounded-t-full rounded-b-sm object-cover"
                  />
                </div>
              </div>

              <div
                aria-hidden="true"
                className="absolute -bottom-6 -left-4 flex size-24 items-center justify-center rounded-full bg-foreground shadow-[0_14px_30px_rgba(27,23,22,0.28)] sm:-left-8 sm:size-28"
              >
                <svg viewBox="0 0 120 120" className="animate-seal-spin size-full">
                  <defs>
                    <path
                      id="heroSealCircle"
                      d="M 60, 60 m -46, 0 a 46,46 0 1,1 92,0 a 46,46 0 1,1 -92,0"
                    />
                  </defs>
                  <circle cx="14" cy="60" r="1.7" fill="#C89538" />
                  <circle cx="106" cy="60" r="1.7" fill="#C89538" />
                  <text
                    fill="#EAD7B0"
                    fontSize="8.6"
                    fontFamily="'Be Vietnam Pro', sans-serif"
                    fontWeight="600"
                    letterSpacing="2.2"
                    dominantBaseline="central"
                  >
                    <textPath href="#heroSealCircle" startOffset="25%" textAnchor="middle">
                      TRANH ĐÔNG HỒ
                    </textPath>
                  </text>
                  <text
                    fill="#EAD7B0"
                    fontSize="8.6"
                    fontFamily="'Be Vietnam Pro', sans-serif"
                    fontWeight="600"
                    letterSpacing="2.2"
                    dominantBaseline="central"
                  >
                    <textPath href="#heroSealCircle" startOffset="75%" textAnchor="middle">
                      500 NĂM DI SẢN
                    </textPath>
                  </text>
                </svg>
                <span className="absolute flex size-10 items-center justify-center rounded-sm border border-[#EAD7B0]/50 bg-primary font-serif text-base font-bold leading-none text-background sm:size-11">
                  Hồ
                </span>
              </div>

              <Link
                to={`/trace/${heroArtwork.batches?.[0]?.batchCode ?? 'DH-2026-003'}`}
                className="group absolute -right-2 -bottom-6 max-w-[235px] rounded-xl border border-border bg-card px-5 py-4 shadow-[0_18px_40px_rgba(27,23,22,0.12)] transition-transform duration-200 hover:-translate-y-1 sm:-right-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-primary">
                    Lô <span translate="no" className="font-mono">{heroArtwork.batches?.[0]?.batchCode ?? 'DH-2026-003'}</span>
                  </span>
                  <ArrowUpRight
                    className="size-3.5 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1.5 font-[family-name:var(--font-artwork)] text-[20px] font-bold not-italic leading-[1.28] tracking-[0.01em] text-foreground break-words">
                  {heroArtwork.title}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{heroWorkshop.name}</p>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Slow Editorial Marquee Ribbon */}
      <div aria-hidden="true" className="overflow-hidden border-y border-border bg-muted/70 py-5">
        <div className="animate-marquee flex w-max items-center gap-8 whitespace-nowrap">
          {[...MARQUEE_PHRASES, ...MARQUEE_PHRASES].map((phrase, idx) => (
            <React.Fragment key={`${phrase}-${idx}`}>
              <span className="font-serif text-xl italic text-primary/90 sm:text-2xl">{phrase}</span>
              <span className="text-sm text-[#C89538]">✦</span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 3. Làng Nghề / Village Story */}
      <section id="lang-nghe" className="bg-background py-20 lg:py-28">
        <div className="mx-auto grid max-w-[1400px] items-start gap-12 px-5 sm:px-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="relative pb-16 sm:pb-20">
              <div className="overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-[0_20px_45px_rgba(27,23,22,0.09)]">
                <img
                  src="/images/craft/workshop-courtyard.jpg"
                  alt="Sân gạch mái ngói xưởng làm tranh dân gian Đông Hồ tại Song Hồ"
                  width={800}
                  height={600}
                  loading="lazy"
                  className="aspect-[4/5] w-full rounded-xl object-cover"
                />
              </div>
              <div className="absolute right-0 bottom-0 w-3/5 overflow-hidden rounded-xl border-4 border-background bg-card shadow-[0_18px_36px_rgba(27,23,22,0.16)]">
                <img
                  src="/images/craft/step-diep-paper.jpg"
                  alt="Nghệ nhân chải lớp bột điệp óng ánh lên nền giấy dó"
                  width={480}
                  height={360}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
            <p className="mt-4 font-serif text-sm italic text-muted-foreground">
              Sân gạch mái ngói ven đê sông Đuống — nơi những thế hệ nghệ nhân Song Hồ gìn giữ nghề chải giấy điệp và in mộc bản thủ công.
            </p>
          </div>

          <div className="lg:col-span-7 lg:pl-6">
            <p className="editorial-eyebrow text-primary">Giới thiệu làng nghề</p>
            <h2 className="mt-3 max-w-xl font-serif text-3xl font-semibold leading-[1.22] text-balance sm:text-4xl lg:text-[2.75rem]">
              Bên bờ sông Đuống, <span className="whitespace-nowrap">một nghề</span> chưa bao giờ ngủ
            </h2>
            <p className="mt-5 max-w-[62ch] font-sans text-[17px] leading-[1.6] text-foreground/80">
              Tranh Đông Hồ không đơn thuần để treo trang trí; mỗi bức tranh là một câu chuyện kể về nếp sống, ước vọng no đủ và tiếng cười hóm hỉnh của người Việt vùng đồng bằng Bắc Bộ suốt hơn năm thế kỷ.
            </p>

            <ol className="mt-10 divide-y divide-border border-y border-border">
              {VILLAGE_TIMELINE.map((item) => (
                <li key={item.era} className="grid gap-3 py-6 sm:grid-cols-12 sm:gap-6">
                  <span className="text-xs font-semibold tracking-[0.03em] text-primary sm:col-span-4 sm:pt-1">
                    {item.era}
                  </span>
                  <div className="sm:col-span-8">
                    <h3 className="font-serif text-xl font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-1.5 font-sans text-base leading-[1.65] text-foreground/80">
                      {item.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* 4. Bộ Sưu Tập Tranh Tiêu Biểu */}
      <section id="bo-suu-tap" className="border-y border-border bg-muted py-20 lg:py-28">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="editorial-eyebrow text-primary">Phòng trưng bày mộc bản</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.22] sm:text-4xl lg:text-[2.75rem]">
                Bộ sưu tập tranh tiêu biểu
              </h2>
            </div>
            <p className="max-w-md font-sans text-[17px] leading-[1.6] text-foreground/80">
              Mỗi ấn bản giữ nguyên tỷ lệ khung tranh cổ trên nền giấy điệp, đính kèm tích truyện dân gian, bảng sắc liệu và mã lô truy xuất QR.
            </p>
          </div>

          <div
            role="group"
            aria-label="Lọc nhanh theo chủ đề tranh"
            className="mt-8 flex flex-wrap items-center gap-2.5"
          >
            {THEME_TABS.map((theme) => {
              const active = selectedTheme === theme
              return (
                <button
                  key={theme}
                  type="button"
                  onClick={() => setSelectedTheme(theme)}
                  aria-pressed={active}
                  className={`min-h-10 rounded-[2px] border px-5 py-2 text-sm font-medium transition-all cursor-pointer active:translate-y-[2px] ${
                    active
                      ? 'border-[#571410] bg-[#8E241E] text-primary-foreground shadow-[inset_0_0_0_2px_rgba(250,246,238,0.22),0_2px_0_#440F0B]'
                      : 'border-[#B89F7A] bg-[#F7EFE0] text-[#5C1C14] shadow-[0_2px_0_#C5AE88] hover:border-[#8E241E] hover:text-[#8E241E]'
                  }`}
                >
                  {theme === 'Tất cả' ? `Tất cả (${allArtworks.length})` : theme}
                </button>
              )
            })}
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
            {filteredArtworks.map((artwork) => (
              <ArtworkCard key={artwork.id} artwork={artwork} />
            ))}
          </div>

          <div className="mt-12 flex justify-center">
            <Link
              to="/artworks"
              className="antique-btn antique-btn-outline inline-flex min-h-12 items-center gap-2 rounded-[3px] px-7 py-3.5 text-sm font-medium"
            >
              Xem toàn bộ {allArtworks.length} tác phẩm &amp; bộ lọc chuyên sâu
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Dark Woodblock Ink Interlude: 5-Step Process */}
      <section id="quy-trinh" className="relative overflow-x-clip bg-foreground py-20 text-background lg:py-28">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-10 right-8 select-none font-serif text-[22rem] italic font-bold leading-none text-background/[0.03]"
        >
          in
        </span>

        <div className="relative mx-auto max-w-[1400px] px-5 sm:px-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="editorial-eyebrow text-[#C89538]">Nghề in ván khắc &amp; nhật ký QR</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.22] text-background sm:text-4xl lg:text-[2.75rem]">
                Năm bước, một bức tranh Đông Hồ
              </h2>
            </div>
            <Link
              to="/trace/DH-2026-001"
              className="antique-btn antique-btn-outline-dark inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[3px] px-5 py-2.5 text-sm font-medium"
            >
              <QrCode className="size-4" aria-hidden="true" />
              Xem nhật ký lô mẫu DH-2026-001
            </Link>
          </div>

          <div className="mt-14 grid items-start gap-12 lg:grid-cols-2 lg:gap-20">
            <div className="lg:sticky lg:top-28">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-[0_28px_60px_rgba(0,0,0,0.45)]">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    key={activeStep.img}
                    src={activeStep.img}
                    alt={activeStep.title}
                    width={800}
                    height={600}
                    loading="lazy"
                    className="h-full w-full object-cover transition-opacity duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground via-foreground/90 to-transparent px-6 pt-20 pb-5">
                    <p className="text-xs font-semibold text-[#C89538]">
                      Bước <span className="font-mono">{activeStep.num}/05</span> · {activeStep.subtitle}
                    </p>
                    <p className="mt-1.5 font-sans text-[15px] leading-[1.55] text-background/95">
                      {activeStep.caption}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <ol className="divide-y divide-white/10 border-b border-white/10">
              {PROCESS_STEPS.map((step, index) => {
                const isActive = index === activeStepIdx
                return (
                  <li key={step.num} className="relative">
                    {isActive && (
                      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#C89538]" />
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveStepIdx(index)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`group flex w-full items-start gap-6 py-7 text-left transition-opacity duration-200 cursor-pointer ${
                        isActive ? 'opacity-100' : 'opacity-50 hover:opacity-85'
                      }`}
                    >
                      <span
                        className={`font-mono text-3xl font-bold leading-none tabular-nums sm:text-4xl ${
                          isActive ? 'text-[#C89538]' : 'text-background/50'
                        }`}
                      >
                        {step.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-serif text-xl font-semibold text-background sm:text-2xl">
                          {step.title}
                        </h3>
                        <p className="mt-2 font-sans text-base leading-[1.65] text-background/80 sm:text-[17px]">
                          {step.desc}
                        </p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* 6. Interactive Ngũ Sắc */}
      <section id="ngu-sac" className="bg-background py-20 lg:py-28">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="editorial-eyebrow text-primary">Ngũ sắc tự nhiên làng Hồ</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.22] sm:text-4xl lg:text-[2.75rem]">
                Màu không mua, màu tự mình lấy
              </h2>
            </div>
            <p className="max-w-md font-sans text-[17px] leading-[1.6] text-foreground/80">
              Chạm vào từng ô màu để khám phá nguồn nguyên liệu khoáng vật – thảo mộc dân gian tạo nên bảng màu truyền thống của Đông Hồ.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Chọn sắc liệu trong bảng Ngũ Sắc Đông Hồ"
            className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5"
          >
            {NGU_SAC_PIGMENTS.map((pigment) => {
              const selected = pigment.id === activePigment.id
              return (
                <button
                  key={pigment.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setActivePigmentId(pigment.id)}
                  style={pigment.isDiep ? undefined : { backgroundColor: pigment.hex }}
                  className={`relative flex h-44 flex-col justify-end overflow-hidden rounded-xl border p-5 text-left transition-all duration-200 sm:h-56 cursor-pointer ${
                    pigment.isDiep ? 'diep-sheen border-border' : 'border-black/10'
                  } ${
                    selected
                      ? 'scale-[1.02] ring-2 ring-primary ring-offset-4 ring-offset-background'
                      : 'hover:-translate-y-1'
                  }`}
                >
                  <span
                    className={`font-serif text-xl font-semibold ${
                      pigment.textLight ? 'text-background' : 'text-foreground'
                    }`}
                  >
                    {pigment.name}
                  </span>
                  <span
                    translate="no"
                    className={`mt-1 font-mono text-xs tracking-wider ${
                      pigment.textLight ? 'text-background/75' : 'text-foreground/70'
                    }`}
                  >
                    {pigment.hex}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-7 flex flex-col items-start gap-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--primitive-shadow-frame)] sm:flex-row sm:items-center sm:p-8">
            <div
              aria-hidden="true"
              style={activePigment.isDiep ? undefined : { backgroundColor: activePigment.hex }}
              className={`size-16 shrink-0 rounded-xl border border-border sm:size-20 ${
                activePigment.isDiep ? 'diep-sheen' : ''
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="editorial-eyebrow text-primary">
                {activePigment.name} · {activePigment.source}
              </p>
              <p className="mt-2 font-sans text-[17px] leading-[1.65] text-foreground sm:text-lg">
                &ldquo;{activePigment.story}&rdquo;
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Một Chuyến Về Kinh Bắc — Workshops, News & Wholesale RFQ */}
      <section id="lien-he" className="border-t border-border bg-muted py-20 lg:py-28">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="editorial-eyebrow text-primary">Xưởng nghệ nhân Song Hồ, Bắc Ninh</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.22] sm:text-4xl lg:text-[2.75rem]">
                Một chuyến về Kinh Bắc
              </h2>
            </div>
            <Link
              to="/map"
              className="antique-btn antique-btn-outline inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[3px] px-5 py-2.5 text-sm font-medium"
            >
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              Mở bản đồ làng nghề
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {allWorkshops.slice(0, 4).map((ws) => (
              <article
                key={ws.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#DECDB3] bg-card shadow-[0_10px_24px_-12px_rgba(68,38,23,0.12)] transition-all hover:-translate-y-1 hover:shadow-lg"
              >
                <Link to={`/workshops/${ws.slug}`} className="flex flex-1 flex-col">
                  <div className="overflow-hidden bg-muted">
                    <img
                      src={ws.images?.[0]?.url ?? '/images/craft/workshop-courtyard.jpg'}
                      alt={ws.name}
                      width={480}
                      height={320}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <span className="text-[11px] font-semibold text-primary">
                      {ws.visitingEnabled ? 'Mở cửa đón khách' : 'Tiếp theo lịch hẹn'}
                    </span>
                    <h3 className="mt-1.5 font-serif text-lg font-bold leading-snug text-foreground group-hover:text-primary">
                      {ws.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-muted-foreground">
                      {ws.story}
                    </p>
                    <p className="mt-4 border-t border-border pt-3 text-[11px] font-medium text-foreground/80">
                      {ws.visitingHours ?? 'Song Hồ, Bắc Ninh'}
                    </p>
                  </div>
                </Link>
              </article>
            ))}
          </div>

          <div className="mt-20 grid items-start gap-12 border-t border-border pt-16 lg:grid-cols-12 lg:gap-16">
            <div className="space-y-8 lg:col-span-7">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="editorial-eyebrow text-primary">Bản tin Ban Quản lý làng nghề</p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold">
                    Sinh hoạt &amp; tin tức cộng đồng
                  </h2>
                </div>
                <Link
                  to="/news"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  Xem tất cả tin tức
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid gap-5 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-card p-5">
                  <MapPin className="size-4 text-primary" aria-hidden="true" />
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">
                    Địa chỉ làng nghề
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-foreground">
                    Song Hồ, Thuận Thành, Bắc Ninh (cách Hà Nội 35 km)
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-5">
                  <Clock className="size-4 text-primary" aria-hidden="true" />
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">Giờ đón khách</p>
                  <p className="mt-1.5 text-sm font-medium text-foreground">
                    08:00 – 17:30 hằng ngày tại các xưởng mở cửa
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-5">
                  <QrCode className="size-4 text-primary" aria-hidden="true" />
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">
                    Truy xuất lô in
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-foreground">
                    Quét mã QR công khai xem đủ 5 công đoạn làm tranh
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {allNews.slice(0, 3).map((post) => {
                  const extra = NEWS_EXTRA_BY_SLUG[post.slug]
                  return (
                    <article
                      key={post.id}
                      className="group rounded-xl border border-border bg-card transition-colors hover:border-[#CFB896]"
                    >
                      <Link
                        to={`/news/${post.slug}`}
                        className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
                      >
                        <img
                          src={extra?.coverUrl ?? '/images/craft/workshop-courtyard.jpg'}
                          alt={post.title}
                          width={160}
                          height={110}
                          loading="lazy"
                          className="aspect-[16/10] w-full shrink-0 rounded-lg object-cover sm:w-36"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground">
                            <span className="font-semibold text-primary">
                              {extra?.category ?? 'Tin làng nghề'}
                            </span>
                            <time
                              dateTime={post.publishedAt ?? post.createdAt}
                              className="inline-flex items-center gap-1 tabular-nums"
                            >
                              <Calendar className="size-3" aria-hidden="true" />
                              {formatDate(post.publishedAt ?? post.createdAt)}
                            </time>
                          </div>
                          <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                            {post.title}
                          </h3>
                          <p className="mt-1.5 line-clamp-2 font-sans text-base leading-[1.6] text-foreground/80">
                            {extra?.excerpt ?? post.body}
                          </p>
                        </div>
                      </Link>
                    </article>
                  )
                })}
              </div>
            </div>

            <div className="lg:col-span-5 lg:mt-12">
              <div className="rounded-2xl border border-border bg-card p-7 shadow-[0_20px_45px_rgba(27,23,22,0.08)] sm:p-10">
                <p className="editorial-eyebrow text-primary">Đặt in sỉ &amp; điều phối lô lớn</p>
                <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug sm:text-3xl">
                  Cần đặt 100 – 1.000 bản tranh kèm mã QR?
                </h3>
                <p className="mt-3 font-sans text-[17px] leading-[1.6] text-foreground/80">
                  Gửi một yêu cầu báo giá (RFQ) duy nhất — các hộ nghệ nhân đủ năng lực sẽ gửi đơn giá, số lượng đáp ứng và hạn giao minh bạch. Đơn hàng lớn được Ban Quản lý điều phối giữa nhiều xưởng để đảm bảo chất lượng thủ công.
                </p>

                <dl className="mt-6 space-y-3 border-y border-border py-5 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-xs font-medium text-muted-foreground">Tối thiểu đặt sỉ</dt>
                    <dd className="font-medium text-foreground">Từ 10 – 50 bản / mẫu</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-xs font-medium text-muted-foreground">
                      Truy xuất nguồn gốc
                    </dt>
                    <dd className="font-medium text-foreground">Tem QR công khai theo lô</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-xs font-medium text-muted-foreground">
                      Điều phối nhiều xưởng
                    </dt>
                    <dd className="font-medium text-foreground">Hỗ trợ bởi Ban Quản lý</dd>
                  </div>
                </dl>

                <div className="mt-7 flex flex-col gap-3">
                  <Link
                    to="/buyer/rfqs/new"
                    className="antique-btn antique-btn-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[3px] px-6 py-3.5 text-sm font-medium"
                  >
                    <Send className="size-4" aria-hidden="true" />
                    Tạo yêu cầu báo giá (RFQ)
                  </Link>
                  <p className="text-center font-serif text-xs italic text-muted-foreground">
                    Mỗi ấn bản đều in tay trên giấy dó quét điệp truyền thống tại Song Hồ.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
