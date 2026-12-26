import { Link } from 'react-router-dom'
import { ArrowUpRight, BadgeCheck, Palette, ShoppingBag, Stamp } from 'lucide-react'
import { showAddToCartToast } from '@/components/common/cartToast'
import { ARCHIVAL_META, getArtworkSizeClassLabel } from '@/data/editorial'
import { formatVndNumber, imageVariant } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart.store'
import type { Artwork } from '@/types/api'
import { BatchStatus } from '@/types/enums'
import { getStock } from '../stock'

export interface ArtworkCardProps {
  artwork: Artwork
  priority?: boolean
  className?: string
}

export function ArtworkCard({ artwork, priority = false, className }: ArtworkCardProps) {
  const addItem = useCartStore((s) => s.addItem)
  const meta = ARCHIVAL_META[artwork.slug]
  const eraLabel = meta?.era ?? 'Cổ truyền'
  const hanNomLabel = meta?.hanNom
  const sizeClassLabel = getArtworkSizeClassLabel(artwork)
  const isPortrait = meta?.aspectRatio === 'portrait'
  const provenanceLabel = meta?.woodblockCount
    ? `In từ ${meta.woodblockCount} ván khắc gỗ`
    : 'Tranh khắc gỗ dân gian'

  const batch = artwork.batches?.[0]
  const batchCode = batch?.batchCode
  const coverSrc = imageVariant(artwork.coverUrl ?? artwork.images?.[0]?.url, 'medium')
  const stock = getStock(artwork)
  const coverAlt = meta?.coverAlt ?? artwork.images?.[0]?.alt ?? artwork.title
  const priceNumber = formatVndNumber(artwork.displayPrice)

  return (
    <article className={cn('group artwork-archival-card flex min-w-0 flex-col rounded-xl p-5', className)}>
      {/* 4 Woodblock Corner Brackets (hoa văn viền góc mộc bản hoài cổ) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 left-2 h-6 w-6 border-t-2 border-l-2 border-primary opacity-60 transition-opacity duration-200 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 right-2 h-6 w-6 border-t-2 border-r-2 border-primary opacity-60 transition-opacity duration-200 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-2 h-6 w-6 border-b-2 border-l-2 border-primary opacity-60 transition-opacity duration-200 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 bottom-2 h-6 w-6 border-r-2 border-b-2 border-primary opacity-60 transition-opacity duration-200 group-hover:opacity-100"
      />

      <div className="relative z-10 flex flex-1 flex-col">
        {/* Quick-add cart action positioned at top-right of mat without nesting inside <Link> */}
        <button
          type="button"
          onClick={() => {
            addItem(artwork.id, 1)
            showAddToCartToast(artwork.title, 1)
          }}
          aria-label={`Thêm ${artwork.title} vào giỏ hàng`}
          title="Thêm vào giỏ hàng"
          className="absolute top-[21px] right-[21px] z-20 flex h-8 w-8 items-center justify-center rounded-full border border-primary/45 bg-paper-card/95 text-primary shadow-sm backdrop-blur-sm transition-all duration-200 hover:scale-105 hover:bg-primary hover:text-primary-foreground cursor-pointer"
        >
          <ShoppingBag className="size-3.5" aria-hidden="true" />
        </button>

        <Link
          to={`/artworks/${artwork.slug}`}
          className="flex flex-1 flex-col focus-visible:outline-offset-4"
        >
          {/* Double-matted passe-partout frame with vermilion woodblock rim */}
          <div className="mb-4 overflow-hidden rounded-lg border border-frame-border bg-paper-mat p-2.5 shadow-inner">
            <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded border-2 border-primary bg-background shadow-md">
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={coverAlt}
                  width={800}
                  height={600}
                  loading={priority ? undefined : 'lazy'}
                  fetchPriority={priority ? 'high' : undefined}
                  className={cn(
                    'transition-transform duration-500 ease-out group-hover:scale-105',
                    isPortrait
                      ? 'max-h-full max-w-full object-contain p-1.5'
                      : 'h-full w-full object-cover',
                  )}
                />
              ) : (
                <span className="text-sm text-muted-foreground">Chưa có ảnh</span>
              )}

              {/* Top-left floating dark batch code pill with warm gold dot */}
              {batchCode && (
                <span
                  translate="no"
                  className="absolute top-2 left-2 flex items-center gap-1 rounded border border-frame-border/40 bg-badge-dark/85 px-2 py-0.5 font-mono text-[10px] tracking-widest text-badge-dark-foreground shadow-sm backdrop-blur-sm"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-hoe-dot"
                  />
                  <span>{batchCode}</span>
                </span>
              )}

              {/* Chỉ hiện khi lô in đã hoàn thành và tra cứu được nhật ký */}
              {batch?.status === BatchStatus.COMPLETED && (
                <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded border border-primary bg-paper-card/95 px-2 py-0.5 text-[9.5px] font-semibold text-primary shadow">
                  <BadgeCheck className="size-3 shrink-0 text-primary" aria-hidden="true" />
                  <span>Có nhật ký lô in</span>
                </span>
              )}
            </div>
          </div>

          {/* Theme eyebrow + Historical era pill */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                />
                <span className="truncate">{artwork.theme ?? 'Tranh dân gian'}</span>
              </span>
              <span className="shrink-0 rounded-full border border-frame-border bg-paper-chip px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                {eraLabel}
              </span>
            </div>

            {/* Artwork title (Source Serif 4 bold) + classical Hán-Nôm label */}
            <h3 className="flex items-baseline justify-between gap-2 font-[family-name:var(--font-artwork)] text-[22px] font-bold leading-[1.28] tracking-[0.01em] text-ink-warm transition-colors group-hover:text-primary sm:text-2xl">
              <span className="min-w-0 flex-1 break-words">{artwork.title}</span>
              {hanNomLabel && (
                <span
                  lang="zh-Hant"
                  translate="no"
                  className="shrink-0 font-serif text-sm font-normal italic tracking-widest text-ink-muted"
                >
                  {hanNomLabel}
                </span>
              )}
            </h3>
          </div>

          {/* Artisan workshop badge row (unified text color across full phrase) */}
          <div className="mt-3 flex items-center gap-2 border-b border-frame-border pb-2.5">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-frame-accent bg-paper-chip text-primary"
            >
              <Palette className="size-3" />
            </span>
            <p className="min-w-0 flex-1 truncate text-[12.5px] text-ink-warm">
              {artwork.workshop ? (
                <>
                  Xưởng tranh: <strong className="font-semibold">{artwork.workshop.name}</strong>
                </>
              ) : (
                <strong className="font-semibold">Làng tranh Đông Hồ, Song Hồ</strong>
              )}
            </p>
          </div>

          {/* Dimension + Price + Circular Vermilion Arrow Seal */}
          <div className="mt-auto pt-3.5">
            <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-3">
              <div className="min-w-0 space-y-0.5">
                <span
                  className={cn(
                    'block text-[13px] font-semibold',
                    stock.canBuy ? 'text-cham' : 'text-ink-muted',
                  )}
                >
                  {stock.label}
                </span>
                {meta && (
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-medium text-ink-brown">
                    <span className="whitespace-nowrap font-mono tabular-nums">{meta.dimensions}</span>
                    <span>({sizeClassLabel})</span>
                  </div>
                )}
              </div>

              <div className="ml-auto flex items-center gap-2.5">
                <div className="text-right">
                  <span className="block text-[10px] uppercase tracking-wider text-ink-muted">
                    Giá tác phẩm
                  </span>
                  {priceNumber ? (
                    <span className="block whitespace-nowrap font-serif text-xl font-bold leading-tight tracking-tight text-primary tabular-nums">
                      {priceNumber} <span className="text-xs font-normal underline">đ</span>
                    </span>
                  ) : (
                    <span className="block whitespace-nowrap font-serif text-base font-bold text-primary">
                      Liên hệ
                    </span>
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary text-primary-foreground shadow-md transition-all duration-200 group-hover:scale-105 group-hover:bg-primary-hover group-hover:shadow-lg"
                >
                  <ArrowUpRight className="size-[18px] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>
            </div>

            {/* Archival dashed provenance footer */}
            <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-dashed border-frame-border pt-2.5 text-[11px] text-ink-muted">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Stamp className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{provenanceLabel}</span>
              </span>
              <span className="shrink-0 italic">Làng Song Hồ, Bắc Ninh</span>
            </div>
          </div>
        </Link>
      </div>
    </article>
  )
}
