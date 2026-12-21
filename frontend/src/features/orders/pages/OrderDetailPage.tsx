import { ArrowLeft, RefreshCw, ImageIcon } from 'lucide-react'
import { Link, useParams, useLocation } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { useArtworksByIds } from '@/features/artworks/hooks'
import { formatVnd, imageVariant } from '@/lib/format'
import type { Order } from '../api'
import { useOrderScope, useOrder } from '../hooks'
import { OrderBadges } from '../OrderBadges'
import { OrderActions } from '../OrderActions'

const date = (value: string) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

function LineItems({ order }: { order: Order }) {
  const artworks = useArtworksByIds(order.items.map((i) => i.artworkId))
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Tác phẩm đã đặt</h2>
      <ul className="divide-y">
        {order.items.map((item) => {
          const artwork = artworks.data?.items.find((a) => a.id === item.artworkId)
          const src = imageVariant(artwork?.coverUrl, 'thumb')
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-3 py-4">
              {src ? (
                <img alt="" src={src} className="size-14 rounded-md object-cover" />
              ) : (
                <ImageIcon className="size-10 text-muted-foreground" />
              )}
              <div className="min-w-32 flex-1">
                {artwork ? (
                  <Link className="font-medium hover:underline" to={'/artworks/' + artwork.slug}>
                    {artwork.title}
                  </Link>
                ) : (
                  <p className="text-sm">Mã tranh {item.artworkId}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  {item.quantity} × {formatVnd(item.unitPrice)}
                </p>
              </div>
              <span>{formatVnd(item.lineTotal)}</span>
            </li>
          )
        })}
      </ul>
      <div className="flex justify-between gap-3 border-t pt-4 text-sm">
        <span>Phí giao hàng</span>
        {formatVnd(order.shippingFee)}
      </div>
      <div className="mt-3 flex flex-wrap justify-between gap-3 font-semibold">
        Tổng thanh toán<span className="text-lg text-primary">{formatVnd(order.totalAmount)}</span>
      </div>
    </section>
  )
}

export default function OrderDetailPage() {
  const { id = '' } = useParams()
  const { base } = useOrderScope()
  const { search } = useLocation()
  const query = useOrder(id)
  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-2">
        <Link className="flex items-center gap-2 text-sm hover:underline" to={base + search}>
          <ArrowLeft className="size-4" />
          Danh sách đơn
        </Link>
        <Button variant="outline" disabled={query.isFetching} onClick={() => query.refetch()}>
          <RefreshCw />
          Làm mới
        </Button>
      </div>
      <QueryState query={query}>
        {(order) => (
          <div className="wrap-anywhere" key={order.id}>
            <PageHeader
              title={'Đơn ' + order.orderCode}
              description={'Đặt lúc ' + date(order.createdAt)}
              actions={<OrderActions key={order.status + order.paymentStatus} order={order} />}
            />
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <LineItems order={order} />
              <div className="grid gap-5 text-sm">
                <section className="grid gap-2 rounded-xl border bg-card p-5">
                  <h2 className="text-base font-semibold">Trạng thái đơn</h2>
                  <OrderBadges order={order} />
                  <p>
                    {order.paymentMethod === 'COD' ? 'Thanh toán khi nhận hàng (COD)' : 'Chuyển khoản ngân hàng'}
                  </p>
                  {order.status === 'PENDING' && order.paymentStatus === 'UNPAID' && order.expiresAt && (
                    <p>Hạn xác nhận · {date(order.expiresAt)}</p>
                  )}
                  {order.confirmedAt && <p>Đã xác nhận · {date(order.confirmedAt)}</p>}
                  {order.paidAt && <p>Đã thu tiền · {date(order.paidAt)}</p>}
                  {order.cancelledAt && <p>Đã hủy · {date(order.cancelledAt)}</p>}
                  {order.cancelReason && <p>Lý do hủy · {order.cancelReason}</p>}
                </section>
                <section className="grid gap-2 rounded-xl border bg-card p-5">
                  <h2 className="text-base font-semibold">Thông tin nhận hàng</h2>
                  <p>
                    {order.receiverName} · {order.receiverPhone}
                  </p>
                  <p>{order.deliveryAddress}</p>
                  {order.note && <p className="border-t pt-3 whitespace-pre-wrap">Ghi chú · {order.note}</p>}
                </section>
              </div>
            </div>
          </div>
        )}
      </QueryState>
    </>
  )
}
