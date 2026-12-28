import { Link, useSearchParams } from 'react-router-dom'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatVnd } from '@/lib/format'
import {
  ORDER_STATUS_LABELS,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  RefundStatus,
} from '@/types/enums'
import { isRefundActive, type OrderListScope } from '../api'
import { useOrders } from '../hooks'

const PAGE_SIZE = 20

const ADMIN_REFUND_FILTERS: (RefundStatus | undefined)[] = [
  undefined,
  RefundStatus.PENDING_ADMIN,
  RefundStatus.AWAITING_WORKSHOP,
  RefundStatus.WORKSHOP_SUBMITTED,
  RefundStatus.REFUNDED,
  RefundStatus.REJECTED,
]

const WORKSHOP_REFUND_FILTERS: (RefundStatus | undefined)[] = [
  undefined,
  RefundStatus.AWAITING_WORKSHOP,
  RefundStatus.WORKSHOP_SUBMITTED,
  RefundStatus.REFUNDED,
]

interface OrderListProps {
  scope: OrderListScope
  /** Đường dẫn trang danh sách, chi tiết nằm ở `${basePath}/:id` */
  basePath: string
  empty: string
}

export function OrderList({ scope, basePath, empty }: OrderListProps) {
  const [params, setParams] = useSearchParams()
  const isRefundQueue = scope === 'refunds' || scope === 'workshopRefunds'
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1)
  const status = !isRefundQueue
    ? Object.values(OrderStatus).find((s) => s === params.get('status'))
    : undefined
  const refundStatus = isRefundQueue
    ? Object.values(RefundStatus).find((s) => s === params.get('refundStatus'))
    : undefined
  const orders = useOrders(scope, { page, limit: PAGE_SIZE, status, refundStatus })

  function setParam(name: 'page' | 'status' | 'refundStatus', value: string | null) {
    const next = new URLSearchParams(params)
    if (name !== 'page') next.delete('page')
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next)
  }

  const refundFilters = scope === 'workshopRefunds' ? WORKSHOP_REFUND_FILTERS : ADMIN_REFUND_FILTERS

  return (
    <div className="space-y-4">
      {isRefundQueue ? (
        <div role="group" aria-label="Lọc theo trạng thái hoàn tiền" className="flex flex-wrap gap-2">
          {refundFilters.map((rs) => (
            <Button
              key={rs ?? 'ACTIVE'}
              size="sm"
              variant={rs === refundStatus ? 'default' : 'outline'}
              aria-pressed={rs === refundStatus}
              onClick={() => setParam('refundStatus', rs ?? null)}
            >
              {rs ? REFUND_STATUS_LABELS[rs] : 'Đang xử lý'}
            </Button>
          ))}
        </div>
      ) : (
        <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
          {[undefined, ...Object.values(OrderStatus)].map((s) => (
            <Button
              key={s ?? 'ALL'}
              size="sm"
              variant={s === status ? 'default' : 'outline'}
              aria-pressed={s === status}
              onClick={() => setParam('status', s ?? null)}
            >
              {s ? ORDER_STATUS_LABELS[s] : 'Tất cả'}
            </Button>
          ))}
        </div>
      )}

      <QueryState
        query={orders}
        isEmpty={(d) => d.items.length === 0}
        empty={status || refundStatus || page > 1 ? 'Không có đơn nào ở mục này' : empty}
      >
        {(data) => (
          <>
            <ul className="divide-y rounded-lg border">
              {data.items.map((o) => (
                <li key={o.id}>
                  <Link
                    to={`${basePath}/${o.id}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 hover:bg-muted/30"
                  >
                    <div className="min-w-0 flex-1 basis-60">
                      <p className="font-medium">
                        {scope === 'mine' ? o.workshop.name : `${o.receiverName} · ${o.receiverPhone}`}
                      </p>
                      {(scope === 'admin' || scope === 'refunds') && (
                        <p className="text-sm">Xưởng: {o.workshop.name}</p>
                      )}
                      {isRefundQueue && o.refund && (
                        <>
                          <p className="text-sm">Lý do hoàn tiền: {o.refund.reason}</p>
                          {o.refund.reference && (
                            <p className="text-xs text-muted-foreground">
                              Mã giao dịch hoàn tiền: <span className="font-mono">{o.refund.reference}</span>
                            </p>
                          )}
                        </>
                      )}
                      <p className="text-sm text-muted-foreground">
                        {o.items.map((i) => `${i.artwork.title} × ${i.quantity}`).join(', ')}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{formatVnd(o.totalAmount)}</p>
                      <p className="text-xs text-muted-foreground">
                        {PAYMENT_METHOD_LABELS[o.paymentMethod]} · {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isRefundQueue && o.refund ? (
                        <StatusBadge status={o.refund.status} label={REFUND_STATUS_LABELS[o.refund.status]} />
                      ) : (
                        <>
                          <StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} />
                          {isRefundActive(o.refund) && o.refund && (
                            <StatusBadge status={o.refund.status} label={REFUND_STATUS_LABELS[o.refund.status]} />
                          )}
                        </>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onPageChange={(p) => setParam('page', p === 1 ? null : String(p))}
              label="đơn hàng"
              unit="đơn"
            />
          </>
        )}
      </QueryState>
    </div>
  )
}
