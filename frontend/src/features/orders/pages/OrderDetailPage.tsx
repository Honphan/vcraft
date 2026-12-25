import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateTime, formatVnd } from '@/lib/format'
import { useAuthStore } from '@/stores/auth.store'
import type { Order } from '@/types/api'
import {
  ORDER_STATUS_LABELS,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  UserRole,
} from '@/types/enums'
import { OrderActions } from '../components/OrderActions'
import { useOrder } from '../hooks'

const REFUND_TEXT = {
  PENDING: 'Đơn đang chờ hoàn tiền, các thao tác khác tạm dừng.',
  REJECTED: 'Yêu cầu hoàn tiền đã bị từ chối.',
  REFUNDED: 'Đơn đã được hoàn tiền.',
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[10rem_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

function BankTransfer({ info }: { info: NonNullable<Order['bankTransfer']> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Chuyển khoản</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>{info.instructions}</p>
        {info.ready && info.bank && (
          <dl className="space-y-2">
            <Row label="Ngân hàng">{info.bank.name}</Row>
            <Row label="Số tài khoản">
              <span className="font-mono">{info.bank.accountNumber}</span>
            </Row>
            <Row label="Chủ tài khoản">{info.bank.accountHolder}</Row>
            <Row label="Số tiền">{formatVnd(info.amount)}</Row>
            <Row label="Nội dung">
              <span className="font-mono break-all">{info.content}</span>
            </Row>
          </dl>
        )}
      </CardContent>
    </Card>
  )
}

/** Dùng chung cho khách mua và nghệ nhân; backend chỉ trả đơn thuộc về người xem. */
export default function OrderDetailPage() {
  const { id = '' } = useParams()
  const isShop = useAuthStore((s) => s.user?.role) === UserRole.ARTISAN
  const order = useOrder(id)

  return (
    <>
      <Link
        to={isShop ? '/artisan/orders' : '/buyer/orders'}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {isShop ? 'Đơn bán lẻ' : 'Đơn hàng của tôi'}
      </Link>
      <QueryState query={order}>
        {(o) => (
          <div className="max-w-3xl space-y-5">
            <PageHeader
              title={isShop ? `Đơn của ${o.receiverName}` : `Đơn từ ${o.workshop.name}`}
              description={`Đặt lúc ${formatDateTime(o.createdAt)}`}
              actions={<StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} />}
            />
            {o.status === OrderStatus.PENDING && o.expiresAt && (
              <p className="rounded-md border border-hoe bg-hoe/15 p-3 text-sm">
                {isShop ? 'Cần xác nhận' : 'Xưởng sẽ xác nhận'} trước {formatDateTime(o.expiresAt)}, quá hạn đơn
                tự huỷ.
              </p>
            )}
            {o.refund && <p className="rounded-md border p-3 text-sm">{REFUND_TEXT[o.refund.status]}</p>}
            {o.status === OrderStatus.CANCELLED && (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">
                Đã huỷ lúc {formatDateTime(o.cancelledAt)}
                {o.cancelReason ? `: ${o.cancelReason}` : '.'}
              </p>
            )}

            <OrderActions key={o.status + o.paymentStatus} order={o} scope={isShop ? 'workshop' : 'mine'} />

            <Card>
              <CardHeader>
                <CardTitle>Tranh đã đặt</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <ul className="divide-y">
                  {o.items.map((i) => (
                    <li key={i.id} className="flex justify-between gap-4 py-2">
                      <span>
                        <Link to={`/artworks/${i.artwork.slug}`} className="font-medium hover:text-primary">
                          {i.artwork.title}
                        </Link>
                        <span className="block text-muted-foreground">
                          {formatVnd(i.unitPrice)} × {i.quantity}
                        </span>
                      </span>
                      <span className="tabular-nums">{formatVnd(i.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="mt-2 space-y-1 border-t pt-3 tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Vận chuyển</dt>
                    <dd>{Number(o.shippingFee) === 0 ? 'Miễn phí' : formatVnd(o.shippingFee)}</dd>
                  </div>
                  <div className="flex justify-between text-base font-semibold">
                    <dt>Tổng cộng</dt>
                    <dd className="text-primary">{formatVnd(o.totalAmount)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {!isShop && o.bankTransfer && <BankTransfer info={o.bankTransfer} />}

            <Card>
              <CardHeader>
                <CardTitle>Giao hàng và thanh toán</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <dl className="space-y-2">
                  <Row label="Mã đơn">
                    <span className="font-mono break-all">{o.orderCode}</span>
                  </Row>
                  <Row label="Người nhận">{o.receiverName}</Row>
                  <Row label="Điện thoại">{o.receiverPhone}</Row>
                  <Row label="Địa chỉ">{o.deliveryAddress}</Row>
                  {o.note && <Row label="Ghi chú">{o.note}</Row>}
                  <Row label="Cách thanh toán">{PAYMENT_METHOD_LABELS[o.paymentMethod]}</Row>
                  <Row label="Tình trạng">
                    {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                    {o.paidAt && ` lúc ${formatDateTime(o.paidAt)}`}
                  </Row>
                </dl>
              </CardContent>
            </Card>
          </div>
        )}
      </QueryState>
    </>
  )
}
