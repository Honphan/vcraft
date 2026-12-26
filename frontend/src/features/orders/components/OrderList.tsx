import { Link, useSearchParams } from 'react-router-dom'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatVnd } from '@/lib/format'
import { ORDER_STATUS_LABELS, OrderStatus, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '@/types/enums'
import type { OrderListScope } from '../api'
import { useOrders } from '../hooks'

const PAGE_SIZE = 20

interface OrderListProps {
  scope: OrderListScope
  /** Đường dẫn trang danh sách, chi tiết nằm ở `${basePath}/:id` */
  basePath: string
  empty: string
}

export function OrderList({ scope, basePath, empty }: OrderListProps) {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1)
  const status = Object.values(OrderStatus).find((s) => s === params.get('status'))
  const orders = useOrders(scope, { page, limit: PAGE_SIZE, status })

  function setParam(name: 'page' | 'status', value: string | null) {
    const next = new URLSearchParams(params)
    if (name === 'status') next.delete('page')
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next)
  }

  return (
    <div className="space-y-4">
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

      <QueryState
        query={orders}
        isEmpty={(d) => d.items.length === 0}
        empty={status || page > 1 ? 'Không có đơn nào ở mục này' : empty}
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
                      {scope === 'refunds' && o.refund && (
                        <p className="text-sm">Lý do hoàn tiền: {o.refund.reason}</p>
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
                    <StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} />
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
