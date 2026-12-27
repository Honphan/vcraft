import { ExternalLink, QrCode } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { BatchQrDialog } from '@/features/traceability/components/BatchQrDialog'
import { useMyBatches } from '@/features/traceability/hooks'
import { getErrorMessage } from '@/lib/api-client'
import type { Order } from '@/types/api'
import { LABELS, OrderStatus, PaymentStatus } from '@/types/enums'
import type { OrderScope } from '../api'
import { useAssignOrderItemBatch } from '../hooks'

type OrderLineItem = Order['items'][number]

const BATCH_EDITABLE_STATUSES: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
  OrderStatus.PROCESSING,
]

interface OrderItemBatchSectionProps {
  order: Order
  item: OrderLineItem
  scope: OrderScope
}

function ArtisanBatchSelector({
  orderId,
  item,
}: {
  orderId: string
  item: OrderLineItem
}) {
  const batches = useMyBatches({ artworkId: item.artworkId, status: 'COMPLETED', limit: 50 }, true)
  const assign = useAssignOrderItemBatch(orderId)
  const list = batches.data?.items ?? []
  const currentId = item.batch?.id ?? item.batchId ?? ''

  async function handleChange(nextValue: string) {
    const batchId = nextValue || null
    try {
      await assign.mutateAsync({ itemId: item.id, batchId })
      toast.success(batchId ? 'Đã gắn lô sản xuất cho tranh trong đơn' : 'Đã bỏ gắn lô sản xuất')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
      <label htmlFor={`batch-select-${item.id}`} className="font-medium text-muted-foreground">
        Lô xuất hàng:
      </label>
      {batches.isPending ? (
        <span className="text-muted-foreground">Đang tải danh sách lô…</span>
      ) : list.length === 0 ? (
        <span className="text-muted-foreground">
          Chưa có lô đã hoàn thành.{' '}
          <Link to="/artisan/batches" className="font-medium text-primary hover:underline">
            Tạo lô mới
          </Link>
        </span>
      ) : (
        <select
          id={`batch-select-${item.id}`}
          aria-label={`Chọn lô sản xuất cho ${item.artwork.title}`}
          value={currentId}
          disabled={assign.isPending}
          onChange={(e) => void handleChange(e.target.value)}
          className="h-8 max-w-full rounded-md border border-input bg-background px-2 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <option value="">Chưa gắn lô</option>
          {list.map((b) => (
            <option key={b.id} value={b.id} disabled={b.status !== 'COMPLETED'}>
              {b.batchCode} ({LABELS[b.status]}
              {b.publicVisible ? '' : ' · đang ẩn'})
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

/** Hiển thị lô sản xuất & mã QR thực tế gắn với đúng tranh trong đơn hàng. */
export function OrderItemBatchSection({ order, item, scope }: OrderItemBatchSectionProps) {
  const canEditBatch =
    scope === 'workshop' &&
    BATCH_EDITABLE_STATUSES.includes(order.status) &&
    order.paymentStatus !== PaymentStatus.REFUNDED &&
    (!order.refund || !!order.refund.resolvedAt)

  const batch = item.batch ?? null

  return (
    <div className="mt-2.5">
      {batch ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-frame-border bg-paper-card/70 p-3">
          {batch.publicVisible && batch.qr ? (
            <BatchQrDialog
              batchCode={batch.batchCode}
              artworkTitle={item.artwork.title}
              status={batch.status}
              completedAt={batch.completedAt}
              initialQrSrc={batch.qr}
              trigger={
                <button
                  type="button"
                  aria-label={`Phóng to mã QR lô ${batch.batchCode}`}
                  title="Bấm để phóng to hoặc tải mã QR"
                  className="shrink-0 overflow-hidden rounded-md border border-frame-border bg-white p-1 shadow-xs transition-transform hover:scale-105 cursor-pointer"
                >
                  <img
                    src={batch.qr}
                    alt={`Mã QR lô ${batch.batchCode} của ${item.artwork.title}`}
                    width={84}
                    height={84}
                    className="size-20 object-contain"
                  />
                </button>
              }
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-md border border-dashed border-frame-border bg-muted/60 text-muted-foreground"
            >
              <QrCode className="size-5" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Lô sản xuất:</span>
              <span translate="no" className="font-mono text-xs font-semibold text-foreground">
                {batch.batchCode}
              </span>
              <StatusBadge status={batch.status} />
            </div>

            {batch.publicVisible ? (
              <div className="flex flex-wrap items-center gap-2">
                <BatchQrDialog
                  batchCode={batch.batchCode}
                  artworkTitle={item.artwork.title}
                  status={batch.status}
                  completedAt={batch.completedAt}
                  initialQrSrc={batch.qr}
                  trigger={
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-7 px-2.5 text-xs"
                      aria-label={`Xem mã QR lô ${batch.batchCode}`}
                    >
                      <QrCode className="size-3.5 text-primary" aria-hidden="true" />
                      Xem QR lớn
                    </Button>
                  }
                />
                <Button asChild size="sm" variant="outline" className="h-7 px-2.5 text-xs">
                  <Link to={`/trace/${encodeURIComponent(batch.batchCode)}`}>
                    <ExternalLink className="size-3" aria-hidden="true" />
                    Xem nhật ký nguồn gốc
                  </Link>
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {scope === 'workshop'
                  ? 'Lô này đang tạm ẩn — bật công khai trong mục Lô sản xuất & QR để khách quét mã.'
                  : 'Xưởng chưa công khai nhật ký truy xuất cho lô này.'}
              </p>
            )}
          </div>
        </div>
      ) : (
        !canEditBatch && (
          <p className="text-xs text-muted-foreground">Chưa gắn mã lô truy xuất cho sản phẩm này.</p>
        )
      )}

      {canEditBatch && <ArtisanBatchSelector orderId={order.id} item={item} />}
    </div>
  )
}
