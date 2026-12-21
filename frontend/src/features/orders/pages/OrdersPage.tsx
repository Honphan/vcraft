import { ChevronRight, RefreshCw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState, EmptyState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { formatDate, formatVnd } from '@/lib/format'
import { statuses, type Status } from '../api'
import { useOrderScope, useOrders } from '../hooks'
import { OrderBadges } from '../OrderBadges'
import { pendingKey } from '../checkout-attempt'
import { useAuthStore } from '@/stores/auth.store'

export default function OrdersPage() {
  const { artisan, base } = useOrderScope()
  const buyer = useAuthStore((s) => s.user?.id)
  const [params, setParams] = useSearchParams()
  const rawPage = Number(params.get('page'))
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const value = params.get('status') ?? ''
  const status = Object.hasOwn(statuses, value) ? (value as Status) : undefined
  const query = useOrders(page, status)
  function go(next: number, filter = status ?? '') {
    setParams({ page: String(next), ...(filter && { status: filter }) })
  }
  return (
    <>
      <PageHeader
        title={artisan ? 'Đơn hàng của xưởng' : 'Đơn mua của tôi'}
        description={
          artisan
            ? 'Xác nhận đơn, theo dõi giao hàng và ghi nhận thanh toán.'
            : 'Theo dõi tình trạng đơn hàng và thanh toán.'
        }
        actions={
          <Button variant="outline" disabled={query.isFetching} onClick={() => query.refetch()}>
            <RefreshCw />
            Làm mới
          </Button>
        }
      />
      {!artisan && buyer && pendingKey(buyer) && (
        <Link className="mb-4 block rounded-lg border p-3 text-sm underline" to="/buyer/checkout">
          Có yêu cầu đặt mua chưa nhận được kết quả. Quay lại kiểm tra
        </Link>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Trạng thái đơn hàng"
          className="rounded-lg border bg-background px-3 py-2 text-sm"
          value={status ?? ''}
          onChange={(e) => go(1, e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          {Object.entries(statuses).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {query.data && <span className="text-sm text-muted-foreground">{query.data.meta.total} đơn hàng</span>}
      </div>
      <QueryState query={query}>
        {({ items, meta }) => (
          <>
            {items.length === 0 ? (
              <EmptyState>
                {page > 1
                  ? 'Trang này không còn đơn hàng.'
                  : status
                    ? 'Không có đơn hàng phù hợp.'
                    : 'Chưa có đơn hàng.'}
                {(page > 1 || status) && (
                  <Button variant="link" onClick={() => go(1, '')}>
                    Xem tất cả
                  </Button>
                )}
              </EmptyState>
            ) : (
              <ul className="divide-y rounded-xl border bg-card">
                {items.map((order) => (
                  <li key={order.id}>
                    <Link
                      to={base + '/' + order.id + '?' + params.toString()}
                      className="flex items-center gap-3 p-4 hover:bg-muted/40"
                    >
                      <div className="grid min-w-0 flex-1 items-center gap-3 lg:grid-cols-[1fr_auto_9rem]">
                        <div className="min-w-0">
                          <p className="font-semibold break-all">{order.orderCode}</p>
                          <p className="text-sm text-muted-foreground wrap-anywhere">
                            {formatDate(order.createdAt)} · {order.items.reduce((sum, i) => sum + i.quantity, 0)}{' '}
                            tranh · {order.receiverName}
                          </p>
                        </div>
                        <OrderBadges order={order} />
                        <div className="lg:text-right">
                          <p className="font-semibold tabular-nums">{formatVnd(order.totalAmount)}</p>
                          <p className="text-xs text-muted-foreground">
                            {order.paymentMethod === 'COD' ? 'COD' : 'Chuyển khoản'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {(page > 1 || meta.totalPages > 1) && (
              <nav
                aria-label="Phân trang"
                className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm"
              >
                <Button
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => go(Math.min(page - 1, meta.totalPages))}
                >
                  Trang trước
                </Button>
                <span>
                  Trang {page} / {meta.totalPages}
                </span>
                <Button variant="outline" disabled={page >= meta.totalPages} onClick={() => go(page + 1)}>
                  Trang sau
                </Button>
              </nav>
            )}
          </>
        )}
      </QueryState>
    </>
  )
}
