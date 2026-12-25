import { useQueryClient } from '@tanstack/react-query'
import * as React from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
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
import { artworksApi } from '@/features/artworks/api'
import { artworkKeys, useArtworksByIds } from '@/features/artworks/hooks'
import { CheckoutPanel } from '@/features/orders/components/CheckoutPanel'
import {
  isUuid,
  serializeCartRfqItems,
  type ResolvedCartItem,
} from '@/features/rfqs/cartToRfq'
import { useModalDialog } from '@/hooks/useModalDialog'
import { formatVnd, imageVariant } from '@/lib/format'
import { useAuthStore } from '@/stores/auth.store'
import { useCartStore, type CartItem } from '@/stores/cart.store'
import type { Artwork, Order } from '@/types/api'
import { UserRole } from '@/types/enums'

type DrawerView = 'cart' | 'checkout' | 'success'

function CartDrawerDialog() {
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const headingId = React.useId()
  const navigate = useNavigate()
  const location = useLocation()

  const user = useAuthStore((s) => s.user)
  const items = useCartStore((s) => s.items)
  const closeCart = useCartStore((s) => s.closeCart)
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const replaceItem = useCartStore((s) => s.replaceItem)
  const removeItem = useCartStore((s) => s.removeItem)
  const removeItems = useCartStore((s) => s.removeItems)

  const [view, setView] = React.useState<DrawerView>('cart')
  const [orders, setOrders] = React.useState<Order[]>([])

  useModalDialog(dialogRef, true, true)

  const cartIds = React.useMemo(() => items.map((entry) => entry.artworkId), [items])
  const uuidIds = React.useMemo(() => cartIds.filter((id) => isUuid(id)), [cartIds])
  const {
    data: artworksData,
    isPending: isArtworksPending,
    isSuccess: isArtworksSuccess,
    isError: isArtworksError,
    isPlaceholderData: isArtworksStale,
  } = useArtworksByIds(uuidIds)

  // Tranh thêm vào giỏ lúc API chưa trả lời mang mã mẫu cục bộ (art-01) nên không đặt mua được:
  // đổi sang tranh thật cùng slug.
  const qc = useQueryClient()
  const sampleIds = cartIds.filter((id) => !isUuid(id)).join()
  React.useEffect(() => {
    for (const { id, slug } of SHOWCASE_ARTWORKS.filter((a) => sampleIds.split(',').includes(a.id))) {
      qc.fetchQuery({
        queryKey: artworkKeys.detail(slug),
        queryFn: () => artworksApi.bySlug(slug),
        staleTime: 30_000,
      }).then(
        (live) => replaceItem(id, live.id),
        () => undefined, // Không có tranh thật tương ứng: giữ lại để tạo yêu cầu báo giá
      )
    }
  }, [sampleIds, qc, replaceItem])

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
        } else if (isArtworksPending || isArtworksStale) {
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
  }, [items, artworksData, isArtworksPending, isArtworksStale, isArtworksSuccess])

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

  const handleCreateRfq = (selected: CartItem[]) => {
    const encoded = serializeCartRfqItems(selected)
    closeCart()
    navigate(encoded ? `/buyer/rfqs/new?items=${encodeURIComponent(encoded)}` : '/buyer/rfqs/new')
  }

  const handleStartCheckout = () => {
    if (user) {
      setView('checkout')
      return
    }
    const from = location.pathname === '/login' ? '/' : location.pathname + location.search
    closeCart()
    toast.info('Đăng nhập tài khoản khách mua để đặt tranh', {
      description: 'Giỏ tranh của bạn vẫn được giữ nguyên.',
    })
    navigate(`/login?redirect=${encodeURIComponent(from)}`)
  }

  const canBuy = !user || user.role === UserRole.BUYER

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
        {view === 'success' ? (
          <div className="flex-1 overflow-y-auto px-6 py-10 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-cham-soft text-cham">
              <CheckCircle2 className="size-8" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-foreground">
              Cảm ơn {orders[0]?.receiverName ?? 'bạn'}!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {orders.length > 1
                ? `Đã ghi nhận ${orders.length} đơn, mỗi xưởng một đơn.`
                : 'Đơn đã được ghi nhận.'}{' '}
              Xưởng sẽ xác nhận trong 24 giờ.
            </p>
            <ul className="mt-5 space-y-2.5 text-left">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link
                    to={`/buyer/orders/${order.id}`}
                    onClick={closeCart}
                    className="block rounded-xl border border-frame-border bg-card p-3.5 text-sm hover:border-primary"
                  >
                    <span className="flex justify-between gap-3 font-semibold">
                      {order.workshop.name}
                      <span className="text-primary tabular-nums">{formatVnd(order.totalAmount)}</span>
                    </span>
                    <span className="mt-1 block font-mono text-[11px] break-all text-muted-foreground">
                      Mã đơn: {order.orderCode}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mx-auto mt-7 flex w-full max-w-xs flex-col gap-2.5">
              <Button asChild className="rounded-full">
                <Link to="/buyer/orders" onClick={closeCart}>
                  Xem đơn hàng của tôi
                </Link>
              </Button>
              <Button type="button" variant="outline" onClick={closeCart} className="rounded-full">
                Tiếp tục khám phá
              </Button>
            </div>
          </div>
        ) : view === 'checkout' && user ? (
          <CheckoutPanel
            user={user}
            items={resolvedItems}
            onBack={() => setView('cart')}
            onCreateRfq={handleCreateRfq}
            onDone={(done) => {
              setOrders(done)
              setView('success')
            }}
          />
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
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <dt>Tạm tính ({totalItems} bản tranh)</dt>
                    <dd className="font-serif text-lg font-bold text-primary tabular-nums">
                      {formatVnd(subtotal)}
                    </dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                  Chưa gồm vận chuyển: 30.000đ mỗi xưởng, miễn phí khi tiền tranh của xưởng từ 1.000.000đ.
                </p>
                {!canBuy && (
                  <p role="status" className="rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs">
                    Chỉ tài khoản khách mua đặt được tranh. Hãy đăng nhập bằng tài khoản khách mua.
                  </p>
                )}

                <div className="space-y-2">
                  <Button
                    type="button"
                    size="lg"
                    className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]"
                    disabled={!canBuy}
                    onClick={handleStartCheckout}
                  >
                    Tiến hành đặt mua
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <button
                    type="button"
                    onClick={() =>
                      // Gồm cả tranh đang tải thông tin; trang yêu cầu báo giá tự tải lại
                      handleCreateRfq(items.filter((i) => !unavailableIds.includes(i.artworkId)))
                    }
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
