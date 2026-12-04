import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ArtworkCard } from '@/features/artworks/components/ArtworkCard'
import { HOME_THEME_TABS } from '@/features/home/data/homeContent'
import type { Artwork } from '@/types/api'

interface FeaturedCollectionSectionProps {
  artworks: Artwork[]
  totalCount: number
}

export function FeaturedCollectionSection({
  artworks,
  totalCount,
}: FeaturedCollectionSectionProps) {
  const [selectedTheme, setSelectedTheme] = React.useState<string>('Tất cả')

  const filteredArtworks = React.useMemo(() => {
    const base =
      selectedTheme === 'Tất cả' ? artworks : artworks.filter((a) => a.theme === selectedTheme)
    return base.slice(0, 6)
  }, [artworks, selectedTheme])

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
          {HOME_THEME_TABS.map((theme) => {
            const active = selectedTheme === theme
            return (
              <button
                key={theme}
                type="button"
                onClick={() => setSelectedTheme(theme)}
                aria-pressed={active}
                className="stamp-filter-btn px-5 py-2 text-sm font-medium"
              >
                {theme === 'Tất cả' ? `Tất cả (${totalCount})` : theme}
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
            Xem toàn bộ {totalCount} tác phẩm &amp; bộ lọc chuyên sâu
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}
