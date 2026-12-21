import * as React from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Minus, Plus, QrCode, Send, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { ImageGallery } from '@/components/common/ImageGallery'
import { Button } from '@/components/ui/button'
import { ARCHIVAL_META, getArtworkCoverUrl, SHOWCASE_ARTWORKS } from '@/data/dongHoShowcase'
import { useArtwork } from '@/features/artworks/hooks'
import { formatVnd } from '@/lib/format'
import { useCartStore } from '@/stores/cart.store'
import { canBuyArtwork } from '../sale-policy'

function ArtworkDetailContent({ slug }: { slug: string }) {
  const artworkQuery = useArtwork(slug)
  const addItem = useCartStore((s) => s.addItem)
  const [cartQty, setCartQty] = React.useState(1)

  const fallbackArtwork = React.useMemo(
    () => SHOWCASE_ARTWORKS.find((item) => item.slug === slug || item.id === slug),
    [slug],
  )
  const artwork = artworkQuery.data ?? fallbackArtwork

  if (artworkQuery.isPending && !artwork) {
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
      <div className="mx-auto max-w-3xl px-5 py-16 text-center">
        <h1 className="font-serif text-2xl font-semibold">Không tìm thấy tác phẩm này</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Bức tranh bạn tìm có thể đã được chuyển lưu trữ hoặc đường dẫn chưa chính xác.
        </p>
        <Button asChild className="mt-6">
          <Link to="/artworks">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay về Bộ sưu tập
          </Link>
        </Button>
      </div>
    )
  }

  const meta = ARCHIVAL_META[artwork.slug]
  const canBuy = Boolean(artworkQuery.data && canBuyArtwork(artwork))
  const maxBuyQuantity = Math.min(20, artwork.stockQuantity)
  const selectedQuantity = Math.min(cartQty, Math.max(1, maxBuyQuantity))
  const galleryImages =
    artwork.images && artwork.images.length > 0
      ? artwork.images
      : [
          {
            id: `${artwork.id}-cover`,
            cloudinaryPublicId: artwork.slug,
            url: getArtworkCoverUrl(artwork),
            alt: meta?.coverAlt ?? artwork.title,
            sortOrder: 1,
          },
        ]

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
              <ImageGallery images={galleryImages} title={artwork.title} />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                <span className="font-mono">Khổ tranh: {meta?.dimensions ?? '37 × 26 cm'}</span>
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
                  <p className="text-xs font-medium text-muted-foreground">Giá ấn bản tham khảo</p>
                  <p className="mt-1 font-serif text-3xl font-bold text-primary tabular-nums">
                    {formatVnd(artwork.displayPrice)}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-medium text-muted-foreground">Chế tác thủ công</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {meta?.woodblockCount
                      ? `${meta.woodblockCount} ván khắc gỗ thị`
                      : 'Giấy điệp truyền thống'}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {canBuy && (
                  <>
                    <div className="inline-flex h-11 items-center rounded-full border border-frame-border bg-card px-1.5">
                      <button
                        type="button"
                        onClick={() => setCartQty(Math.max(1, selectedQuantity - 1))}
                        aria-label="Giảm số lượng chọn mua"
                        className="flex size-8 items-center justify-center rounded-full text-foreground hover:bg-muted cursor-pointer"
                      >
                        <Minus className="size-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-8 text-center font-mono text-sm font-semibold tabular-nums">
                        {selectedQuantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCartQty(Math.min(maxBuyQuantity, selectedQuantity + 1))}
                        disabled={selectedQuantity >= maxBuyQuantity}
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
                        addItem(artwork.id, selectedQuantity)
                        toast.success(
                          `Đã thêm “${artwork.title}” (+${selectedQuantity}) vào giỏ hàng`,
                        )
                      }}
                    >
                      <ShoppingBag className="size-4" aria-hidden="true" />
                      Thêm vào giỏ hàng
                    </Button>
                  </>
                )}
                {!canBuy && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      addItem(artwork.id, 1)
                      toast.success(`Đã lưu “${artwork.title}” để yêu cầu báo giá`)
                    }}
                  >
                    <Send className="size-4" aria-hidden="true" />
                    Lưu mẫu để báo giá
                  </Button>
                )}

                <Button asChild variant="outline" size="lg" className="h-11 rounded-full px-5">
                  <Link to={`/buyer/rfqs/new?artworkId=${encodeURIComponent(artwork.id)}`}>
                    <Send className="size-4" aria-hidden="true" />
                    Yêu cầu báo giá mua sỉ
                  </Link>
                </Button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {canBuy
                  ? `Còn ${artwork.stockQuantity} tranh có thể mua trực tiếp.`
                  : 'Tác phẩm hiện chưa thể mua trực tiếp. Bạn vẫn có thể yêu cầu báo giá mua sỉ.'}
              </p>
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
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {artwork.batches.map((b) => (
                      <Button key={b.batchCode} asChild variant="outline" size="sm">
                        <Link to={`/trace/${b.batchCode}`}>
                          <QrCode className="size-3.5 text-primary" aria-hidden="true" />
                          {b.batchCode}
                        </Link>
                      </Button>
                    ))}
                  </div>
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
