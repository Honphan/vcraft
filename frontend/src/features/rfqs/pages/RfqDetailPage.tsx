import { AlertCircle, CheckCircle2, Loader2, Play } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, formatVnd } from '@/lib/format'
import { useAuthStore } from '@/stores/auth.store'
import { AllocationStatus, RfqStatus, UserRole } from '@/types/enums'
import { BidAllocationPanel } from '../components/BidAllocationPanel'
import { InviteWorkshopsDialog } from '../components/InviteWorkshopsDialog'
import { ReferenceImage } from '../components/ReferenceImage'
import { RfqStatusSteps } from '../components/RfqStatusSteps'
import { SendRfqDialog } from '../components/SendRfqDialog'
import {
  useChangeRfqStatus,
  useCompleteRfq,
  useRfq,
  useRfqAllocations,
  useRfqBids,
} from '../hooks'

/** Khớp với backend: khách huỷ được trước khi vào sản xuất, đang sản xuất thì chỉ ban quản lý huỷ */
const CANCELLABLE: RfqStatus[] = [RfqStatus.DRAFT, RfqStatus.SENT, RfqStatus.BIDDING, RfqStatus.ACCEPTED]
const HAS_ALLOCATIONS: RfqStatus[] = [RfqStatus.ACCEPTED, RfqStatus.IN_PRODUCTION, RfqStatus.DELIVERED]

/** Dùng chung cho khách (chủ yêu cầu) và ban quản lý (điều phối). */
export default function RfqDetailPage() {
  const { id = '' } = useParams()
  const isAdmin = useAuthStore((s) => s.user?.role) === UserRole.ADMIN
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
        const canCancel =
          CANCELLABLE.includes(r.status) || (isAdmin && r.status === RfqStatus.IN_PRODUCTION)
        const isOpen = r.status === RfqStatus.SENT || r.status === RfqStatus.BIDDING

        return (
          <>
            <PageHeader
              title={r.title}
              description={`${r.quantity.toLocaleString('vi-VN')} bản${r.requiredDate ? ` · cần trước ${formatDate(r.requiredDate)}` : ''}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  {!isAdmin && r.status === RfqStatus.DRAFT && (
                    <>
                      <Button asChild variant="outline">
                        <Link to={`/buyer/rfqs/${r.id}/edit`}>Sửa nháp</Link>
                      </Button>
                      <SendRfqDialog rfq={r} />
                    </>
                  )}
                  {isAdmin && isOpen && <InviteWorkshopsDialog rfq={r} />}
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
                  {!isAdmin && r.status === RfqStatus.IN_PRODUCTION && (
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
                  {canCancel && (
                    <ConfirmDialog
                      trigger={
                        <Button variant="destructive" disabled={isActionPending}>
                          Huỷ yêu cầu
                        </Button>
                      }
                      title="Huỷ yêu cầu báo giá?"
                      description={
                        r.status === RfqStatus.IN_PRODUCTION
                          ? 'Các xưởng sẽ dừng phần việc chưa xong. Phần đã hoàn thành được giữ nguyên. Không mở lại được.'
                          : 'Các xưởng sẽ không báo giá được nữa. Không mở lại được yêu cầu đã huỷ.'
                      }
                      reason={{
                        label: r.status === RfqStatus.IN_PRODUCTION ? 'Lý do huỷ' : 'Lý do huỷ (không bắt buộc)',
                        required: r.status === RfqStatus.IN_PRODUCTION,
                      }}
                      confirmLabel="Xác nhận huỷ"
                      onConfirm={(reason) =>
                        changeStatus
                          .mutateAsync({
                            version: r.version,
                            status: RfqStatus.CANCELLED,
                            reason: reason || undefined,
                          })
                          .then(() => toast.success('Đã huỷ yêu cầu'))
                      }
                    />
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

            {r.cancelReason && (
              <p className="mt-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">
                Lý do huỷ: {r.cancelReason}
              </p>
            )}

            <div className="mt-6 space-y-2 text-sm">
              {isAdmin && r.buyer && (
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Khách:</strong> {r.buyer.fullName} · {r.buyer.email}
                </p>
              )}
              {r.artwork && (
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Mẫu tranh:</strong>{' '}
                  <Link to={`/artworks/${r.artwork.slug}`} className="text-primary hover:underline">
                    {r.artwork.title}
                  </Link>
                </p>
              )}
              {Boolean(r.invitations?.length) && (
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Xưởng đã mời:</strong>{' '}
                  {r.invitations?.map((i) => i.workshop.name).join(', ')}
                </p>
              )}
              {r.deliveryAddress && (
                <p className="text-muted-foreground">
                  <strong className="text-foreground">Địa chỉ nhận hàng:</strong> {r.deliveryAddress}
                </p>
              )}
              {r.description && <p className="max-w-3xl whitespace-pre-line">{r.description}</p>}
              <ReferenceImage rfq={r} />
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
                <EmptyState>
                  {isAdmin ? 'Khách chưa gửi yêu cầu này' : 'Gửi yêu cầu để các xưởng bắt đầu chào giá'}
                </EmptyState>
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
