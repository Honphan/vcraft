import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ARCHIVAL_META, SHOWCASE_ARTWORKS, getArtworkCoverUrl } from '@/data/dongHoShowcase'
import { useArtworksByIds } from '@/features/artworks/hooks'
import {
  isUuid,
  serializeCartRfqItems,
  type ResolvedCartItem,
} from '@/features/rfqs/cartToRfq'
import { useModalDialog } from '@/hooks/useModalDialog'
import { formatVnd, imageVariant } from '@/lib/format'
import { useAuthStore } from '@/stores/auth.store'
import { useCartStore } from '@/stores/cart.store'
import type { Artwork } from '@/types/api'

type DrawerView = 'cart' | 'checkout' | 'success'

const FREE_SHIPPING_THRESHOLD = 1_000_000
const STANDARD_SHIPPING_FEE = 35_000

function CartDrawerDialog() {
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const headingId = React.useId()
  const navigate = useNavigate()

  const user = useAuthStore((s) => s.user)
  const items = useCartStore((s) => s.items)
  const closeCart = useCartStore((s) => s.closeCart)
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const removeItems = useCartStore((s) => s.removeItems)
  const clear = useCartStore((s) => s.clear)

  const [view, setView] = React.useState<DrawerView>('cart')
  const [customerName, setCustomerName] = React.useState(() => user?.fullName ?? '')
  const [phone, setPhone] = React.useState('')
  const [email, setEmail] = React.useState(() => user?.email ?? '')
  const [address, setAddress] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [orderCode, setOrderCode] = React.useState<string | null>(null)
  const [orderedCount, setOrderedCount] = React.useState(0)
  const [orderedTotal, setOrderedTotal] = React.useState(0)

  useModalDialog(dialogRef, true, true)

  const cartIds = React.useMemo(() => items.map((entry) => entry.artworkId), [items])
  const uuidIds = React.useMemo(() => cartIds.filter((id) => isUuid(id)), [cartIds])
  const {
    data: artworksData,
    isPending: isArtworksPending,
    isSuccess: isArtworksSuccess,
    isError: isArtworksError,
  } = useArtworksByIds(uuidIds)

  const { resolvedItems, unavailableIds, isLoadingFresh } = React.useMemo(() => {
    const liveMap = new Map<string, Artwork>()
    for (const item of artworksData?.items ?? []) {
      liveMap.set(item.id, item)
    }
    const showcaseMap = new Map<string, Artwork>()
    for (const item of SHOWCASE_ARTWORKS) {
      showcaseMap.set(item.id, item)
    }

    const resolved: ResolvedCartItem[] = []
    const unavailable: string[] = []
    let loadingAny = false

    for (const entry of items) {
      const id = entry.artworkId
      if (isUuid(id)) {
        const live = liveMap.get(id)
        if (live) {
          resolved.push({ artwork: live, quantity: entry.quantity })
        } else if (isArtworksPending) {
          loadingAny = true
        } else if (isArtworksSuccess) {
          unavailable.push(id)
        } else {
          const fallback = showcaseMap.get(id)
          if (fallback) {
            resolved.push({ artwork: fallback, quantity: entry.quantity })
          }
        }
      } else {
        const showcase = showcaseMap.get(id)
        if (showcase) {
          resolved.push({ artwork: showcase, quantity: entry.quantity })
        } else {
          unavailable.push(id)
        }
      }
    }

    return {
      resolvedItems: resolved,
      unavailableIds: unavailable,
      isLoadingFresh: loadingAny,
    }
  }, [items, artworksData, isArtworksPending, isArtworksSuccess])

  const totalItems = React.useMemo(
    () => resolvedItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [resolvedItems],
  )
  const subtotal = React.useMemo(
    () =>
      resolvedItems.reduce(
        (sum, entry) => sum + (Number(entry.artwork.displayPrice ?? 0) || 0) * entry.quantity,
        0,
      ),
    [resolvedItems],
  )
  const shippingFee =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE
  const total = subtotal + shippingFee

  const handleCreateRfq = () => {
    const encoded = serializeCartRfqItems(
      resolvedItems.map((entry) => ({
        artworkId: entry.artwork.id,
        quantity: entry.quantity,
      })),
    )
    closeCart()
    navigate(encoded ? `/buyer/rfqs/new?items=${encodeURIComponent(encoded)}` : '/buyer/rfqs/new')
  }

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (resolvedItems.length === 0) return

    const suffix = String(Math.floor(1000 + Math.random() * 9000))
    const code = `DH-ORD-2026-${suffix}`
    setOrderCode(code)
    setOrderedCount(totalItems)
    setOrderedTotal(total)
    clear()
    setView('success')
    toast.success(`Đặt mua thành công (${code})`, {
      description: 'Xưởng nghệ nhân sẽ liên hệ xác nhận đóng ống trúc & giao tranh.',
    })
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onClose={closeCart}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="fixed inset-y-0 right-0 m-0 ml-auto h-dvh max-h-dvh w-[min(94vw,29rem)] border-l border-frame-border bg-background p-0 text-foreground shadow-[var(--primitive-shadow-panel)]"
    >
      <div className="flex h-full min-h-0 flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full border border-frame-border bg-card text-primary">
              <ShoppingBag className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h1 id={headingId} className="font-serif text-lg font-semibold leading-tight">
                {view === 'checkout'
                  ? 'Thông tin nhận tranh'
                  : view === 'success'
                    ? 'Đơn đặt tranh đã ghi nhận'
                    : `Giỏ tranh (${totalItems})`}
              </h1>
              <p className="text-[11px] text-muted-foreground">
                Ấn bản giấy điệp thủ công từ Song Hồ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Đóng giỏ hàng"
            className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary cursor-pointer"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {view === 'success' && orderCode ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-cham-soft text-cham">
              <CheckCircle2 className="size-8" aria-hidden="true" />
            </span>
            <p className="mt-4 font-mono text-xs font-semibold text-primary">
              MÃ ĐƠN: {orderCode}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-foreground">
              Cảm ơn {customerName.trim() || 'bạn'}!
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Đơn gồm <strong>{orderedCount}</strong> bản in truyền thống với tổng giá trị{' '}
              <strong className="text-primary">{formatVnd(orderedTotal)}</strong> đã được ghi nhận.
            </p>
            <div className="mt-7 flex w-full max-w-xs flex-col gap-2.5">
              <Button type="button" onClick={closeCart} className="rounded-full">
                Tiếp tục khám phá
              </Button>
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/artworks" onClick={closeCart}>
                  Xem thêm tác phẩm khác
                </Link>
              </Button>
            </div>
          </div>
        ) : view === 'checkout' ? (
          <form onSubmit={handleCheckoutSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              <div className="rounded-xl border border-frame-border bg-card p-3.5 text-xs">
                <p className="font-semibold text-foreground">
                  Tóm tắt: {totalItems} bản tranh · Tổng thanh toán{' '}
                  <span className="font-serif text-sm font-bold text-primary tabular-nums">
                    {formatVnd(total)}
                  </span>
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  {shippingFee === 0
                    ? 'Miễn phí ống trúc bảo quản & vận chuyển toàn quốc.'
                    : `Đã gồm ${formatVnd(shippingFee)} phí đóng ống trúc chống ẩm.`}
                </p>
              </div>

              <div>
                <label
                  htmlFor="cart-customer-name"
                  className="text-xs font-semibold text-foreground"
                >
                  Họ và tên người nhận <span className="text-primary">*</span>
                </label>
                <input
                  id="cart-customer-name"
                  name="fullname"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Châu"
                  className="editorial-underline mt-1 w-full text-[15px] text-foreground"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cart-customer-phone"
                    className="text-xs font-semibold text-foreground"
                  >
                    Số điện thoại <span className="text-primary">*</span>
                  </label>
                  <input
                    id="cart-customer-phone"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    enterKeyHint="next"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912 345 678"
                    className="editorial-underline mt-1 w-full text-[15px] text-foreground"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cart-customer-email"
                    className="text-xs font-semibold text-foreground"
                  >
                    Email nhận mã lô QR <span className="text-primary">*</span>
                  </label>
                  <input
                    id="cart-customer-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ten@congty.vn"
                    className="editorial-underline mt-1 w-full text-[15px] text-foreground"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cart-customer-address"
                  className="text-xs font-semibold text-foreground"
                >
                  Địa chỉ giao tranh <span className="text-primary">*</span>
                </label>
                <input
                  id="cart-customer-address"
                  name="street-address"
                  type="text"
                  autoComplete="street-address"
                  enterKeyHint="next"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Số nhà, phố/phường, quận/huyện, tỉnh/thành…"
                  className="editorial-underline mt-1 w-full text-[15px] text-foreground"
                />
              </div>

              <div>
                <label
                  htmlFor="cart-customer-notes"
                  className="text-xs font-semibold text-foreground"
                >
                  Ghi chú đóng khung hoặc ống cuộn
                </label>
                <textarea
                  id="cart-customer-notes"
                  name="notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ví dụ: Cuộn trong ống trúc quà tặng, giao giờ hành chính…"
                  className="mt-1.5 w-full rounded-lg border border-border bg-card p-3 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border bg-card px-5 py-4">
              <Button type="button" variant="outline" size="sm" onClick={() => setView('cart')}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                Quay lại
              </Button>
              <Button type="submit" size="lg" className="rounded-full px-5">
                Xác nhận đặt mua
              </Button>
            </div>
          </form>
        ) : isLoadingFresh && resolvedItems.length === 0 ? (
          <div className="flex-1 space-y-4 px-5 py-6">
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-20 animate-pulse rounded-lg bg-muted" />
          </div>
        ) : resolvedItems.length === 0 && unavailableIds.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <span className="flex size-16 items-center justify-center rounded-full border border-frame-border bg-card text-muted-foreground">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-serif text-xl font-semibold text-foreground">
              Giỏ hàng đang trống
            </h2>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Hãy chọn những bức tranh Đông Hồ trên giấy điệp yêu thích từ Bộ sưu tập để lưu hoặc tạo yêu cầu đặt in sỉ.
            </p>
            <Button asChild size="lg" className="mt-6 rounded-full px-6">
              <Link to="/artworks" onClick={closeCart}>
                Khám phá Bộ sưu tập
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        ) : (
          <>
            {unavailableIds.length > 0 && (
              <div
                role="status"
                className="mx-5 mt-4 flex items-start justify-between gap-3 rounded-lg border border-destructive/30 bg-primary-soft px-3.5 py-2.5 text-xs text-foreground"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <p>
                    Có <strong>{unavailableIds.length}</strong> mẫu tranh không còn trưng bày hoặc đã bị xưởng xóa.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    removeItems(unavailableIds)
                    toast.info('Đã dọn các mẫu tranh không còn khả dụng')
                  }}
                  className="shrink-0 font-semibold text-primary underline underline-offset-2 cursor-pointer"
                >
                  Xóa khỏi giỏ
                </button>
              </div>
            )}

            {isArtworksError && uuidIds.length > 0 && (
              <p className="mx-5 mt-3 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                Không tải được thông tin tranh mới nhất từ máy chủ.
              </p>
            )}

            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5 py-3">
              {resolvedItems.map(({ artwork, quantity }) => {
                const coverSrc =
                  imageVariant(artwork.coverUrl, 'thumb') ?? getArtworkCoverUrl(artwork)
                const dimensions = ARCHIVAL_META[artwork.slug]?.dimensions ?? '37 × 26 cm'
                const unitPrice = Number(artwork.displayPrice ?? 0) || 0

                return (
                  <li key={artwork.id} className="flex gap-3.5 py-4">
                    <Link
                      to={`/artworks/${artwork.slug}`}
                      onClick={closeCart}
                      className="flex h-20 w-24 shrink-0 items-center justify-center rounded-lg border border-frame-border bg-paper-mat p-1.5"
                    >
                      <img
                        src={coverSrc}
                        alt={artwork.title}
                        width={96}
                        height={80}
                        className="max-h-full max-w-full rounded-sm object-contain"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/artworks/${artwork.slug}`}
                          onClick={closeCart}
                          className="truncate font-[family-name:var(--font-artwork)] text-base font-bold text-ink-warm hover:text-primary"
                        >
                          {artwork.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            removeItem(artwork.id)
                            toast.info('Đã xóa tranh khỏi giỏ hàng')
                          }}
                          aria-label={`Xóa ${artwork.title} khỏi giỏ hàng`}
                          className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-primary/10 hover:text-primary cursor-pointer"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {dimensions} · {formatVnd(artwork.displayPrice)}/bản
                      </p>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-frame-border bg-card">
                          <button
                            type="button"
                            onClick={() => updateQuantity(artwork.id, quantity - 1)}
                            aria-label={`Giảm số lượng ${artwork.title}`}
                            className="flex size-7 items-center justify-center rounded-full text-foreground hover:bg-muted cursor-pointer"
                          >
                            <Minus className="size-3" aria-hidden="true" />
                          </button>
                          <span className="min-w-7 text-center font-mono text-xs font-semibold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(artwork.id, quantity + 1)}
                            aria-label={`Tăng số lượng ${artwork.title}`}
                            className="flex size-7 items-center justify-center rounded-full text-foreground hover:bg-muted cursor-pointer"
                          >
                            <Plus className="size-3" aria-hidden="true" />
                          </button>
                        </div>
                        <span className="font-serif text-sm font-bold text-primary tabular-nums">
                          {unitPrice > 0 ? formatVnd(unitPrice * quantity) : 'Liên hệ'}
                        </span>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>

            {resolvedItems.length > 0 && (
              <div className="space-y-4 border-t border-border bg-card px-5 py-4">
                <dl className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <dt>Tạm tính ({totalItems} bản tranh)</dt>
                    <dd className="font-medium text-foreground tabular-nums">{formatVnd(subtotal)}</dd>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <dt>Ống trúc bảo quản &amp; vận chuyển</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {shippingFee === 0 ? 'Miễn phí (≥ 1.000.000đ)' : formatVnd(shippingFee)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-semibold">
                    <dt>Tổng cộng</dt>
                    <dd className="font-serif text-lg font-bold text-primary tabular-nums">
                      {formatVnd(total)}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <Button
                    type="button"
                    size="lg"
                    className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]"
                    onClick={() => setView('checkout')}
                  >
                    Tiến hành đặt mua
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <button
                    type="button"
                    onClick={handleCreateRfq}
                    className="flex w-full items-center justify-center gap-1.5 py-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    <Send className="size-3.5" aria-hidden="true" />
                    Đặt số lượng lớn? Tạo yêu cầu báo giá ({resolvedItems.length} mẫu tranh)
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}

export function CartDrawer() {
  const isOpen = useCartStore((s) => s.isOpen)
  if (!isOpen) return null
  return <CartDrawerDialog />
}
