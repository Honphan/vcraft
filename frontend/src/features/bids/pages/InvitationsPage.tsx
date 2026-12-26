import { AlertCircle, CheckCircle2, Loader2, Play, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import type { ArtisanAllocationTargetStatus } from '@/features/rfqs/api'
import { ReferenceImage } from '@/features/rfqs/components/ReferenceImage'
import { useInvitedRfqs } from '@/features/rfqs/hooks'
import { usePageParam } from '@/hooks/usePageParam'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, formatVnd } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Rfq } from '@/types/api'
import { AllocationStatus, BidStatus, RfqStatus } from '@/types/enums'
import { BidFormDialog } from '../components/BidFormDialog'
import { useMyBids, useUpdateAllocationStatus, useWithdrawBid } from '../hooks'

/** Nơi giao và người nhận. Liên hệ của khách chỉ có sau khi khách chọn báo giá của xưởng. */
function DeliveryInfo({ rfq }: { rfq: Partial<Pick<Rfq, 'deliveryAddress' | 'buyer'>> }) {
  return (
    <>
      <p className="text-sm">
        <span className="text-muted-foreground">Giao tới:</span>{' '}
        {rfq.deliveryAddress || 'khách chưa ghi địa chỉ, hãy hỏi lại khi chốt đơn'}
      </p>
      {rfq.buyer && (
        <p className="text-sm">
          <span className="text-muted-foreground">Khách hàng:</span> {rfq.buyer.fullName}
          {rfq.buyer.email && (
            <>
              {' · '}
              <a href={`mailto:${rfq.buyer.email}`} className="text-primary hover:underline">
                {rfq.buyer.email}
              </a>
            </>
          )}
        </p>
      )}
    </>
  )
}

const OPEN_FOR_BID_CHANGE: RfqStatus[] = [RfqStatus.SENT, RfqStatus.BIDDING]
const INVITATIONS_PAGE_SIZE = 20

export default function InvitationsPage() {
  const { page, setPage, params, setFilter } = usePageParam()
  const tab = params.get('tab') === 'allocations' ? 'allocations' : 'invitations'
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const rfqs = useInvitedRfqs({ page, limit: INVITATIONS_PAGE_SIZE })
  const myBids = useMyBids({ page, limit: INVITATIONS_PAGE_SIZE }, tab === 'allocations')
  const withdraw = useWithdrawBid()
  const updateAllocation = useUpdateAllocationStatus()

  function handleTabChange(nextTab: 'invitations' | 'allocations') {
    setFilter('tab', nextTab === 'allocations' ? nextTab : undefined)
    setActionError(null)
  }

  async function handleWithdraw(bidId: string) {
    setActionError(null)
    try {
      await withdraw.mutateAsync(bidId)
      setConfirmWithdrawId(null)
      toast.success('Đã rút báo giá')
    } catch (err) {
      const message = getErrorMessage(err)
      setActionError(message)
      toast.error(message)
    }
  }

  async function handleAllocationProgress(
    allocationId: string,
    status: ArtisanAllocationTargetStatus,
  ) {
    setActionError(null)
    try {
      await updateAllocation.mutateAsync({ allocationId, status })
      toast.success(
        status === AllocationStatus.IN_PRODUCTION
          ? 'Đã cập nhật tiến độ: Đang sản xuất'
          : 'Đã báo hoàn thành phần việc',
      )
    } catch (err) {
      const message = getErrorMessage(err)
      setActionError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <PageHeader
        title="Yêu cầu báo giá & đơn sỉ"
        description="Gửi hoặc rút báo giá cho lời mời và cập nhật tiến độ phần sản lượng được phân bổ"
      />

      <div role="tablist" className="mb-6 flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'invitations'}
          onClick={() => handleTabChange('invitations')}
          className={cn(
            'rounded-full border px-4 py-1.5 text-sm transition-colors',
            tab === 'invitations' && 'border-primary bg-primary/10 font-medium text-primary',
          )}
        >
          Lời mời báo giá
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'allocations'}
          onClick={() => handleTabChange('allocations')}
          className={cn(
            'rounded-full border px-4 py-1.5 text-sm transition-colors',
            tab === 'allocations' && 'border-primary bg-primary/10 font-medium text-primary',
          )}
        >
          Báo giá đã gửi &amp; tiến độ sản xuất
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {tab === 'invitations' ? (
        <QueryState query={rfqs} isEmpty={(d) => d.items.length === 0} empty="Chưa có yêu cầu báo giá nào">
          {(data) => {
            return (
              <div className="space-y-4">
                <ul className="divide-y rounded-lg border bg-card">
                  {data.items.map((r) => {
                    const myBid = r.bids?.[0]
                    const isOpen = OPEN_FOR_BID_CHANGE.includes(r.status)
                    const isWithdrawn = myBid?.status === BidStatus.WITHDRAWN
                    const canBid = (!myBid || isWithdrawn) && isOpen
                    const canWithdraw =
                      Boolean(myBid) && myBid?.status === BidStatus.SUBMITTED && isOpen
                    const isConfirmingWithdraw = myBid && confirmWithdrawId === myBid.id

                    return (
                      <li key={r.id} className="flex flex-wrap items-center gap-4 p-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{r.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {r.quantity.toLocaleString('vi-VN')} bản
                            {r.requiredDate && ` · cần trước ${formatDate(r.requiredDate)}`}
                            {r.artwork && ` · mẫu "${r.artwork.title}"`}
                          </p>
                          <DeliveryInfo rfq={r} />
                          {myBid && (
                            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                              <span>
                                Bạn đã chào {formatVnd(myBid.unitPrice)}/bản · nhận{' '}
                                {myBid.offeredQuantity.toLocaleString('vi-VN')} bản
                              </span>
                              <StatusBadge status={myBid.status} />
                            </p>
                          )}
                          {(r.description || r.referenceImageUrl) && (
                            <details className="mt-2 text-sm">
                              <summary className="cursor-pointer text-primary">Xem mô tả và ảnh tham khảo</summary>
                              <div className="space-y-3 pt-2">
                                {r.description && <p className="max-w-3xl whitespace-pre-line">{r.description}</p>}
                                <ReferenceImage rfq={r} />
                              </div>
                            </details>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={r.status} />
                          {canBid && (
                            <BidFormDialog
                              rfq={r}
                              triggerLabel={isWithdrawn ? 'Gửi lại báo giá' : 'Chào giá'}
                              initialBid={isWithdrawn ? myBid : null}
                            />
                          )}
                          {canWithdraw && myBid && (
                            isConfirmingWithdraw ? (
                              <div className="flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  disabled={withdraw.isPending}
                                  aria-busy={withdraw.isPending && withdraw.variables === myBid.id}
                                  onClick={() => void handleWithdraw(myBid.id)}
                                >
                                  {withdraw.isPending && withdraw.variables === myBid.id && (
                                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                                  )}
                                  {withdraw.isPending && withdraw.variables === myBid.id
                                    ? 'Đang rút…'
                                    : 'Xác nhận rút'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={withdraw.isPending}
                                  onClick={() => setConfirmWithdrawId(null)}
                                >
                                  Huỷ
                                </Button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setConfirmWithdrawId(myBid.id)}
                              >
                                <Undo2 className="size-3.5" aria-hidden="true" />
                                Rút báo giá
                              </Button>
                            )
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>

                <Pagination
                  label="lời mời báo giá"
                  unit="yêu cầu"
                  page={data.meta.page}
                  totalPages={data.meta.totalPages}
                  total={data.meta.total}
                  onPageChange={setPage}
                />
              </div>
            )
          }}
        </QueryState>
      ) : (
        <QueryState
          query={myBids}
          isEmpty={(d) => d.items.length === 0}
          empty="Xưởng chưa gửi báo giá nào"
        >
          {(data) => (
            <>
              <ul className="divide-y rounded-lg border bg-card">
                {data.items.map((b) => {
                  const allocation = b.allocation
                  const rfqStatus = b.rfq?.status
                  const canStartProduction =
                    allocation &&
                    rfqStatus === RfqStatus.IN_PRODUCTION &&
                    allocation.status === AllocationStatus.ASSIGNED
                  const canCompleteProduction =
                    allocation &&
                    rfqStatus === RfqStatus.IN_PRODUCTION &&
                    allocation.status === AllocationStatus.IN_PRODUCTION

                  return (
                    <li key={b.id} className="flex flex-wrap items-center gap-4 p-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{b.rfq?.title ?? 'Yêu cầu báo giá'}</p>
                          {rfqStatus && <StatusBadge status={rfqStatus} />}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Giá chào: {formatVnd(b.unitPrice)}/bản · Nhận tối đa{' '}
                          {b.offeredQuantity.toLocaleString('vi-VN')} bản · {b.leadDays} ngày
                        </p>
                        {allocation && (
                          <p className="flex flex-wrap items-center gap-2 text-sm">
                            <span>
                              Được phân bổ:{' '}
                              <strong className="tabular-nums">
                                {allocation.allocatedQuantity.toLocaleString('vi-VN')} bản
                              </strong>{' '}
                              ({formatVnd(Number(b.unitPrice) * allocation.allocatedQuantity)})
                            </span>
                            <StatusBadge status={allocation.status} />
                          </p>
                        )}
                        {b.rfq?.requiredDate && (
                          <p className="text-sm">
                            <span className="text-muted-foreground">Cần hàng trước:</span>{' '}
                            {formatDate(b.rfq.requiredDate)}
                          </p>
                        )}
                        {b.rfq && b.status === BidStatus.ACCEPTED && <DeliveryInfo rfq={b.rfq} />}
                        {allocation && rfqStatus === RfqStatus.ACCEPTED && (
                          <p className="text-xs text-muted-foreground">
                            Chờ khách hoặc ban quản lý bấm “Bắt đầu sản xuất” để cập nhật tiến độ.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={b.status} />
                      {canStartProduction && allocation && (() => {
                            const isStartingThis =
                              updateAllocation.isPending &&
                              updateAllocation.variables?.allocationId === allocation.id &&
                              updateAllocation.variables?.status === AllocationStatus.IN_PRODUCTION
                            return (
                              <Button
                                size="sm"
                                disabled={updateAllocation.isPending}
                                aria-busy={isStartingThis}
                                onClick={() =>
                              void handleAllocationProgress(
                                allocation.id,
                                AllocationStatus.IN_PRODUCTION,
                              )
                                }
                              >
                                {isStartingThis ? (
                                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Play className="size-3.5" aria-hidden="true" />
                                )}
                                {isStartingThis ? 'Đang cập nhật…' : 'Bắt đầu sản xuất'}
                              </Button>
                            )
                          })()}
                      {canCompleteProduction && allocation && (() => {
                            const isCompletingThis =
                              updateAllocation.isPending &&
                              updateAllocation.variables?.allocationId === allocation.id &&
                              updateAllocation.variables?.status === AllocationStatus.COMPLETED
                            return (
                              <Button
                                size="sm"
                                disabled={updateAllocation.isPending}
                                aria-busy={isCompletingThis}
                            onClick={() =>
                              void handleAllocationProgress(
                                allocation.id,
                                AllocationStatus.COMPLETED,
                              )
                            }
                              >
                                {isCompletingThis ? (
                                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                                )}
                                {isCompletingThis ? 'Đang báo hoàn thành…' : 'Báo hoàn thành'}
                              </Button>
                            )
                          })()}
                      </div>
                    </li>
                  )
                })}
              </ul>
              <Pagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                total={data.meta.total}
                onPageChange={setPage}
                label="báo giá đã gửi"
                unit="báo giá"
              />
            </>
          )}
        </QueryState>
      )}
    </>
  )
}
