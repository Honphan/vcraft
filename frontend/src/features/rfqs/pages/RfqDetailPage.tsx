import { AlertCircle, CheckCircle2, Loader2, Play } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, formatVnd } from '@/lib/format'
import { AllocationStatus, RfqStatus } from '@/types/enums'
import { BidAllocationPanel } from '../components/BidAllocationPanel'
import { RfqStatusSteps } from '../components/RfqStatusSteps'
import { SendRfqDialog } from '../components/SendRfqDialog'
import {
  useChangeRfqStatus,
  useCompleteRfq,
  useRfq,
  useRfqAllocations,
  useRfqBids,
} from '../hooks'

/** Khớp với RFQ_TRANSITIONS ở backend: chỉ huỷ được trước khi vào sản xuất */
const CANCELLABLE: RfqStatus[] = [RfqStatus.DRAFT, RfqStatus.SENT, RfqStatus.BIDDING, RfqStatus.ACCEPTED]
const HAS_ALLOCATIONS: RfqStatus[] = [RfqStatus.ACCEPTED, RfqStatus.IN_PRODUCTION, RfqStatus.DELIVERED]

export default function RfqDetailPage() {
  const { id = '' } = useParams()
  const rfq = useRfq(id)
  const bids = useRfqBids(id, Boolean(rfq.data && rfq.data.status !== RfqStatus.DRAFT))
  const allocations = useRfqAllocations(
    id,
    Boolean(rfq.data && HAS_ALLOCATIONS.includes(rfq.data.status)),
  )
  const changeStatus = useChangeRfqStatus(id)
  const completeRfq = useCompleteRfq(id)
  const [actionError, setActionError] = useState<string | null>(null)
  const [allocationDirty, setAllocationDirty] = useState(false)

  const isStarting =
    changeStatus.isPending && changeStatus.variables?.status === RfqStatus.IN_PRODUCTION
  const isCancelling =
    changeStatus.isPending && changeStatus.variables?.status === RfqStatus.CANCELLED
  const isCompleting = completeRfq.isPending
  const isActionPending = changeStatus.isPending || completeRfq.isPending

  const run = (p: Promise<unknown>, ok: string) => {
    setActionError(null)
    return p.then(
      () => toast.success(ok),
      (err) => {
        const message = getErrorMessage(err)
        setActionError(message)
        toast.error(message)
      },
    )
  }

  return (
    <QueryState query={rfq}>
      {(r) => {
        const allocationsReady = allocations.isSuccess && !allocations.isError
        const allocationList = allocationsReady ? (allocations.data ?? []) : []
        const hasAllocations = allocationList.length > 0
        const allCompleted =
          hasAllocations && allocationList.every((a) => a.status === AllocationStatus.COMPLETED)
        const allocationSignature = allocationsReady
          ? allocationList.map((a) => `${a.bidId}:${a.allocatedQuantity}`).join(',')
          : 'locked'

        return (
          <>
            <PageHeader
              title={r.title}
              description={`${r.quantity.toLocaleString('vi-VN')} bản · cần trước ${formatDate(r.requiredDate)}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  {r.status === RfqStatus.DRAFT && <SendRfqDialog rfq={r} />}
                  {r.status === RfqStatus.ACCEPTED && hasAllocations && (
                    <Button
                      disabled={isActionPending || allocationDirty}
                      aria-busy={isStarting}
                      title={allocationDirty ? 'Lưu phân bổ đang sửa trước khi bắt đầu sản xuất' : undefined}
                      onClick={() =>
                        run(
                          changeStatus.mutateAsync({
                            version: r.version,
                            status: RfqStatus.IN_PRODUCTION,
                          }),
                          'Đã chuyển đơn sang trạng thái đang sản xuất',
                        )
                      }
                    >
                      {isStarting ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Play className="size-4" aria-hidden="true" />
                      )}
                      {isStarting ? 'Đang bắt đầu…' : 'Bắt đầu sản xuất'}
                    </Button>
                  )}
                  {r.status === RfqStatus.IN_PRODUCTION && (
                    <Button
                      disabled={isActionPending || !allCompleted}
                      aria-busy={isCompleting}
                      title={
                        allCompleted
                          ? 'Xác nhận đã nhận đủ hàng'
                          : 'Chờ toàn bộ xưởng báo hoàn thành trước khi xác nhận giao hàng'
                      }
                      onClick={() =>
                        run(
                          completeRfq.mutateAsync({ version: r.version }),
                          'Đã xác nhận hoàn thành và giao hàng',
                        )
                      }
                    >
                      {isCompleting ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                      )}
                      {isCompleting ? 'Đang xác nhận…' : 'Xác nhận đã giao hàng'}
                    </Button>
                  )}
                  {CANCELLABLE.includes(r.status) && (
                    <Button
                      variant="destructive"
                      disabled={isActionPending}
                      aria-busy={isCancelling}
                      onClick={() =>
                        run(
                          changeStatus.mutateAsync({
                            version: r.version,
                            status: RfqStatus.CANCELLED,
                          }),
                          'Đã huỷ yêu cầu',
                        )
                      }
                    >
                      {isCancelling && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                      {isCancelling ? 'Đang huỷ…' : 'Huỷ yêu cầu'}
                    </Button>
                  )}
                </div>
              }
            />
            {actionError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            )}
            <RfqStatusSteps status={r.status} />

            <div className="mt-6 space-y-2 text-sm">
              {r.deliveryAddress && (
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Địa chỉ nhận hàng:</strong> {r.deliveryAddress}
                </p>
              )}
              {r.description && <p className="max-w-3xl whitespace-pre-line">{r.description}</p>}
            </div>

            {HAS_ALLOCATIONS.includes(r.status) && (
              <section className="mt-10">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">Phân bổ sản lượng &amp; tiến độ các xưởng</h2>
                  {hasAllocations && (
                    <span className="text-sm text-muted-foreground">
                      Hoàn thành:{' '}
                      <strong className="text-foreground">
                        {allocationList.filter((a) => a.status === AllocationStatus.COMPLETED).length}/
                        {allocationList.length}
                      </strong>{' '}
                      xưởng
                    </span>
                  )}
                </div>

                <QueryState
                  query={allocations}
                  isEmpty={(d) => d.length === 0}
                  empty="Chưa có phân bổ sản lượng — hãy chọn báo giá và chia sản lượng ở bảng bên dưới."
                >
                  {(items) => (
                    <div className="overflow-x-auto rounded-lg border bg-card">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-left">
                          <tr>
                            <th className="p-3">Xưởng thực hiện</th>
                            <th className="p-3">Sản lượng giao</th>
                            <th className="p-3">Đơn giá</th>
                            <th className="p-3">Thành tiền</th>
                            <th className="p-3">Tiến độ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {items.map((a) => {
                            const unitPrice = a.bid?.unitPrice ? Number(a.bid.unitPrice) : null
                            return (
                              <tr key={a.id}>
                                <td className="p-3 font-medium">
                                  {a.bid?.workshop?.name ?? 'Xưởng nghệ nhân'}
                                </td>
                                <td className="p-3 tabular-nums">
                                  {a.allocatedQuantity.toLocaleString('vi-VN')} bản
                                </td>
                                <td className="p-3 tabular-nums">
                                  {unitPrice !== null ? formatVnd(unitPrice) : '—'}
                                </td>
                                <td className="p-3 tabular-nums">
                                  {unitPrice !== null ? formatVnd(unitPrice * a.allocatedQuantity) : '—'}
                                </td>
                                <td className="p-3">
                                  <StatusBadge status={a.status} />
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </QueryState>
              </section>
            )}

            <section className="mt-10">
              <h2 className="mb-4 text-lg font-semibold">Báo giá từ các xưởng</h2>
              {r.status === RfqStatus.DRAFT ? (
                <EmptyState>Gửi yêu cầu để các xưởng bắt đầu chào giá</EmptyState>
              ) : (
                <QueryState query={bids} isEmpty={(d) => d.length === 0} empty="Chưa có xưởng nào chào giá">
                  {(items) => (
                    <BidAllocationPanel
                      key={`${r.id}-${r.version}-${allocationSignature}`}
                      rfq={r}
                      bids={items}
                      allocations={allocationList}
                      allocationsReady={allocationsReady}
                      allocationsError={allocations.isError}
                      allocationsLoading={allocations.isPending}
                      onRetryAllocations={() => void allocations.refetch()}
                      onDirtyChange={setAllocationDirty}
                    />
                  )}
                </QueryState>
              )}
            </section>
          </>
        )
      }}
    </QueryState>
  )
}
