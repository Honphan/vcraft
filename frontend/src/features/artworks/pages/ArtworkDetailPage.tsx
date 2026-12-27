import * as React from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Minus, Plus, QrCode, Send, ShoppingBag } from 'lucide-react'
import { showAddToCartToast } from '@/components/common/cartToast'
import { ImageGallery } from '@/components/common/ImageGallery'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { PageError } from '@/components/common/PageMessage'
import { ARCHIVAL_META } from '@/data/editorial'
import { useArtwork } from '@/features/artworks/hooks'
import { getStock } from '@/features/artworks/stock'
import { BatchQrDialog } from '@/features/traceability/components/BatchQrDialog'
import { usePageTitle } from '@/hooks/usePageTitle'
import { formatVnd } from '@/lib/format'
import { useCartStore } from '@/stores/cart.store'

function ArtworkDetailContent({ slug }: { slug: string }) {
  const artworkQuery = useArtwork(slug)
  const addItem = useCartStore((s) => s.addItem)
  const [cartQty, setCartQty] = React.useState(1)

  const artwork = artworkQuery.data
  usePageTitle(artwork?.title)

  if (artworkQuery.isPending) {
    return (
      <div className="mx-auto max-w-[1400px] px-5 py-12 sm:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="aspect-[4/3] animate-pulse rounded-2xl bg-muted lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <div className="h-10 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-24 w-full animate-pulse rounded bg-muted" />
            <div className="h-44 w-full animate-pulse rounded bg-muted" />
          </div>
        </div>
      </div>
    )
  }

  if (!artwork) {
    return (
      <PageError
        error={artworkQuery.error}
        onRetry={() => void artworkQuery.refetch()}
        notFoundTitle="Không tìm thấy tác phẩm này"
        notFoundText="Bức tranh có thể đã được lưu trữ hoặc đường dẫn chưa chính xác."
        action={
          <Button asChild variant="outline">
            <Link to="/artworks">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Quay về Bộ sưu tập
            </Link>
          </Button>
        }
      />
    )
  }

  const stock = getStock(artwork)
  const maxQty = stock.canBuy ? Math.min(99, artwork.stockQuantity) : 99
  const meta = ARCHIVAL_META[artwork.slug]
  const galleryImages =
    artwork.images && artwork.images.length > 0
      ? artwork.images
      : artwork.coverUrl
        ? [{ id: artwork.id, url: artwork.coverUrl, alt: meta?.coverAlt ?? null, sortOrder: 0 }]
        : []

  return (
    <div className="bg-background py-10 lg:py-14">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
        <nav aria-label="Đường dẫn trang" className="text-xs font-medium text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link to="/" className="hover:text-primary">
                Trang chủ
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link to="/artworks" className="hover:text-primary">
                Bộ sưu tập
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">
              {artwork.title}
            </li>
          </ol>
        </nav>

        <div className="mt-7 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="woodblock-frame rounded-2xl p-4 sm:p-6">
              <ImageGallery images={galleryImages} title={artwork.title} fit="contain" expandable />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                {meta && <span className="font-mono">Khổ tranh: {meta.dimensions}</span>}
                {meta?.hanNom && (
                  <span lang="zh-Hant" translate="no" className="font-serif italic">
                    {meta.hanNom}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-8 lg:col-span-6">
            <div>
              {artwork.workshop && (
                <Link
                  to={`/workshops/${artwork.workshop.slug}`}
                  className="editorial-eyebrow text-primary hover:underline"
                >
                  {artwork.workshop.name}
                </Link>
              )}

              <h1
                id="main-content"
                tabIndex={-1}
                className="mt-3 font-[family-name:var(--font-artwork)] text-[36px] font-bold not-italic leading-[1.22] tracking-normal text-foreground break-words sm:text-[44px] lg:text-[54px]"
              >
                {artwork.title}
              </h1>

              <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-y border-border py-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Giá ấn bản tham khảo
                  </p>
                  <p className="mt-1 font-serif text-3xl font-bold text-primary tabular-nums">
                    {formatVnd(artwork.displayPrice)}
                  </p>
                  <p className={stock.canBuy ? 'mt-1 text-sm font-semibold text-cham' : 'mt-1 text-sm font-semibold'}>
                    {stock.label}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-medium text-muted-foreground">
                    Chế tác thủ công
                  </p>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {meta?.woodblockCount ? `${meta.woodblockCount} ván khắc gỗ thị` : 'Giấy điệp truyền thống'}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <div className="inline-flex h-11 items-center rounded-full border border-frame-border bg-card px-1.5">
                  <button
                    type="button"
                    onClick={() => setCartQty((q) => Math.max(1, q - 1))}
                    aria-label="Giảm số lượng chọn mua"
                    className="flex size-8 items-center justify-center rounded-full text-foreground hover:bg-muted cursor-pointer"
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </button>
                  <span className="min-w-8 text-center font-mono text-sm font-semibold tabular-nums">
                    {cartQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCartQty((q) => Math.min(maxQty, q + 1))}
                    aria-label="Tăng số lượng chọn mua"
                    className="flex size-8 items-center justify-center rounded-full text-foreground hover:bg-muted cursor-pointer"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </button>
                </div>

                <Button
                  type="button"
                  size="lg"
                  className="antique-btn antique-btn-primary h-11 rounded-[3px] px-5"
                  onClick={() => {
                    addItem(artwork.id, cartQty)
                    showAddToCartToast(artwork.title, cartQty)
                  }}
                >
                  <ShoppingBag className="size-4" aria-hidden="true" />
                  Thêm vào giỏ hàng
                </Button>

                <Button asChild variant="outline" size="lg" className="h-11 rounded-full px-5">
                  <Link to={`/buyer/rfqs/new?artworkId=${encodeURIComponent(artwork.id)}`}>
                    <Send className="size-4" aria-hidden="true" />
                    Yêu cầu báo giá mua sỉ
                  </Link>
                </Button>
              </div>
              {!stock.canBuy && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {artwork.saleEnabled
                    ? 'Tranh tạm hết hàng bán lẻ. Bạn có thể gửi yêu cầu báo giá để xưởng in thêm.'
                    : 'Xưởng chưa bán lẻ mẫu này. Thêm vào giỏ để gom mẫu, rồi gửi yêu cầu báo giá.'}
                </p>
              )}
            </div>

            {artwork.story && (
              <section className="space-y-3">
                <p className="editorial-eyebrow text-primary">Tích truyện dân gian</p>
                <p className="max-w-[64ch] font-sans text-[17px] leading-[1.65] whitespace-pre-line text-foreground/85">
                  {artwork.story}
                </p>
              </section>
            )}

            <section className="woodblock-frame rounded-2xl p-6">
              <p className="editorial-eyebrow text-primary">Thông số chất liệu &amp; mộc bản</p>
              <dl className="mt-4 divide-y divide-border text-sm">
                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-xs font-semibold text-muted-foreground">Chủ đề</dt>
                  <dd className="sm:col-span-2">{artwork.theme ?? '—'}</dd>
                </div>
                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-xs font-semibold text-muted-foreground">Giấy điệp</dt>
                  <dd className="sm:col-span-2">{artwork.paperType ?? '—'}</dd>
                </div>
                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-xs font-semibold text-muted-foreground">Kỹ thuật</dt>
                  <dd className="sm:col-span-2">{artwork.technique ?? '—'}</dd>
                </div>
              </dl>

              {artwork.batches && artwork.batches.length > 0 && (
                <div className="mt-5 border-t border-border pt-4">
                  <h2 className="text-sm font-semibold text-foreground">Truy xuất theo lô in</h2>
                  <ul className="mt-2.5 space-y-2">
                    {artwork.batches.map((b) => (
                      <li
                        key={b.batchCode}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-frame-border bg-paper-card/70 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/trace/${encodeURIComponent(b.batchCode)}`}
                            translate="no"
                            className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            <QrCode className="size-3.5 text-primary" aria-hidden="true" />
                            {b.batchCode}
                          </Link>
                          <StatusBadge status={b.status} />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <BatchQrDialog
                            batchCode={b.batchCode}
                            artworkTitle={artwork.title}
                            status={b.status}
                            completedAt={b.completedAt}
                          />
                          <Button asChild variant="outline" size="sm">
                            <Link to={`/trace/${encodeURIComponent(b.batchCode)}`}>Xem nhật ký</Link>
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ArtworkDetailPage() {
  const { slug = '' } = useParams()
  return <ArtworkDetailContent key={slug} slug={slug} />
}
