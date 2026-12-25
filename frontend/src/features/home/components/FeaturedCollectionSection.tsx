import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { QueryState } from '@/components/common/QueryState'
import { ArtworkCard } from '@/features/artworks/components/ArtworkCard'
import { useArtworks } from '@/features/artworks/hooks'
import { ALL_THEMES, THEME_FILTERS } from '@/features/artworks/themes'

/** `totalCount` là tổng số tranh đang trưng bày, bỏ trống khi chưa tải xong. */
export function FeaturedCollectionSection({ totalCount }: { totalCount?: number }) {
  const [selectedTheme, setSelectedTheme] = React.useState<string>(ALL_THEMES)
  const artworks = useArtworks({ limit: 6, theme: selectedTheme === ALL_THEMES ? undefined : selectedTheme })

  return (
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
          {THEME_FILTERS.map((theme) => {
            const active = selectedTheme === theme
            return (
              <button
                key={theme}
                type="button"
                onClick={() => setSelectedTheme(theme)}
                aria-pressed={active}
                className="stamp-filter-btn px-5 py-2 text-sm font-medium"
              >
                {theme === ALL_THEMES && totalCount ? `${theme} (${totalCount})` : theme}
              </button>
            )
          })}
        </div>

        <div className="mt-10">
          <QueryState
            query={artworks}
            isEmpty={(d) => d.items.length === 0}
            empty="Chưa có tranh nào trong chủ đề này"
          >
            {(data) => (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
                {data.items.map((artwork) => (
                  <ArtworkCard key={artwork.id} artwork={artwork} />
                ))}
              </div>
            )}
          </QueryState>
        </div>

        <div className="mt-12 flex justify-center">
          <Link
            to="/artworks"
            className="antique-btn antique-btn-outline inline-flex min-h-12 items-center gap-2 rounded-[3px] px-7 py-3.5 text-sm font-medium"
          >
            Xem toàn bộ tác phẩm
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}
