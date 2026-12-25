import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUpRight, QrCode, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MARQUEE_PHRASES } from '@/features/home/data/homeContent'
import { imageVariant } from '@/lib/format'
import { siteImage } from '@/lib/siteImage'
import type { Artwork } from '@/types/api'

/** Chưa có tranh nào thì hiện ảnh minh hoạ của làng nghề, không gắn với xưởng hay mã lô. */
export function HeroSection({ artwork }: { artwork?: Artwork }) {
  const navigate = useNavigate()
  const [batchCode, setBatchCode] = React.useState('')
  const heroBatchCode = artwork?.batches?.[0]?.batchCode

  const handleTraceSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleaned = batchCode.trim()
    if (!cleaned) return
    navigate(`/trace/${encodeURIComponent(cleaned)}`)
  }

  return (
    <>
      <section
        id="top"
        className="relative overflow-hidden bg-background pt-10 pb-20 sm:pt-14 sm:pb-24 lg:pt-16 lg:pb-28"
      >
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

            <dl className="mt-10 grid grid-cols-3 gap-3 border-t border-border pt-6 sm:mt-12 sm:gap-6 sm:pt-7">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Năm lịch sử</dt>
                <dd className="mt-1 font-serif text-xl font-bold text-primary tabular-nums sm:text-3xl">
                  500+
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Màu tự nhiên</dt>
                <dd className="mt-1 font-serif text-xl font-bold text-primary tabular-nums sm:text-3xl">
                  100%
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Di sản phi vật thể</dt>
                <dd className="mt-1 font-serif text-xl font-bold text-primary sm:text-3xl">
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
                    src={imageVariant(artwork?.coverUrl, 'large') ?? siteImage('artworks/ga-dai-cat.webp')}
                    alt={artwork?.coverUrl ? artwork.title : 'Tranh dân gian Đông Hồ Gà Đại Cát'}
                    width={1200}
                    height={1642}
                    fetchPriority="high"
                    className="h-full w-full rounded-t-full rounded-b-sm object-cover"
                  />
                </div>
              </div>

              <div
                aria-hidden="true"
                className="absolute -bottom-5 left-2 flex size-20 items-center justify-center rounded-full bg-foreground shadow-[0_14px_30px_rgba(27,23,22,0.28)] sm:-bottom-6 sm:-left-8 sm:size-28"
              >
                <svg viewBox="0 0 120 120" className="animate-seal-spin size-full">
                  <defs>
                    <path
                      id="heroSealCircle"
                      d="M 60, 60 m -46, 0 a 46,46 0 1,1 92,0 a 46,46 0 1,1 -92,0"
                    />
                  </defs>
                  <circle cx="14" cy="60" r="1.7" fill="var(--hoe)" />
                  <circle cx="106" cy="60" r="1.7" fill="var(--hoe)" />
                  <text
                    fill="var(--hoe-light)"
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
                    fill="var(--hoe-light)"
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
                <span className="absolute flex size-10 items-center justify-center rounded-sm border border-hoe-light/50 bg-primary font-serif text-base font-bold leading-none text-background sm:size-11">
                  Hồ
                </span>
              </div>

              {artwork && heroBatchCode && (
                <Link
                  to={`/trace/${heroBatchCode}`}
                  className="group absolute right-2 -bottom-5 max-w-[205px] rounded-xl border border-border bg-card px-3.5 py-3 shadow-[0_18px_40px_rgba(27,23,22,0.12)] transition-transform duration-200 hover:-translate-y-1 sm:-right-6 sm:-bottom-6 sm:max-w-[235px] sm:px-5 sm:py-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-primary">
                      Lô{' '}
                      <span translate="no" className="font-mono">
                        {heroBatchCode}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="size-3.5 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 font-[family-name:var(--font-artwork)] text-base font-bold not-italic leading-[1.28] tracking-[0.01em] text-foreground break-words sm:mt-1.5 sm:text-[20px]">
                    {artwork.title}
                  </p>
                  <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{artwork.workshop?.name}</p>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Slow Editorial Marquee Ribbon (strictly contained inside main 1400px column) */}
      <div aria-hidden="true" className="bg-background py-1">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
          <div className="border-y border-border bg-muted/70 px-3 py-4 sm:px-5">
            <div className="marquee-mask overflow-hidden">
              <div className="animate-marquee flex w-max">
                {[0, 1].map((copyIdx) => (
                  <div
                    key={copyIdx}
                    className="flex shrink-0 items-center gap-8 pr-8 whitespace-nowrap"
                  >
                    {MARQUEE_PHRASES.map((phrase, idx) => (
                      <React.Fragment key={`${copyIdx}-${phrase}-${idx}`}>
                        <span className="font-serif text-xl italic text-primary/90 sm:text-2xl">
                          {phrase}
                        </span>
                        <span className="text-sm text-hoe">✦</span>
                      </React.Fragment>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
