import { CheckCircle2, Play, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import type { ArtisanAllocationTargetStatus } from '@/features/rfqs/api'
import { useInvitedRfqs } from '@/features/rfqs/hooks'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, formatVnd } from '@/lib/format'
import { cn } from '@/lib/utils'
import { AllocationStatus, BidStatus, RfqStatus } from '@/types/enums'
import { BidFormDialog } from '../components/BidFormDialog'
import { useMyBids, useUpdateAllocationStatus, useWithdrawBid } from '../hooks'

const OPEN_FOR_BID_CHANGE: RfqStatus[] = [RfqStatus.SENT, RfqStatus.BIDDING]

export default function InvitationsPage() {
  const [tab, setTab] = useState<'invitations' | 'allocations'>('invitations')
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null)

  const rfqs = useInvitedRfqs({ limit: 50 })
  const myBids = useMyBids()
  const withdraw = useWithdrawBid()
  const updateAllocation = useUpdateAllocationStatus()

  async function handleWithdraw(bidId: string) {
    try {
      await withdraw.mutateAsync(bidId)
      setConfirmWithdrawId(null)
      toast.success('Đã rút báo giá')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  async function handleAllocationProgress(
    allocationId: string,
    status: ArtisanAllocationTargetStatus,
  ) {
    try {
      await updateAllocation.mutateAsync({ allocationId, status })
      toast.success(
        status === AllocationStatus.IN_PRODUCTION
          ? 'Đã cập nhật tiến độ: Đang sản xuất'
          : 'Đã báo hoàn thành phần việc',
      )
    } catch (err) {
      toast.error(getErrorMessage(err))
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
          onClick={() => setTab('invitations')}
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
          onClick={() => setTab('allocations')}
          className={cn(
            'rounded-full border px-4 py-1.5 text-sm transition-colors',
            tab === 'allocations' && 'border-primary bg-primary/10 font-medium text-primary',
          )}
        >
          Báo giá đã gửi &amp; tiến độ sản xuất
        </button>
      </div>

      {tab === 'invitations' ? (
        <QueryState query={rfqs} isEmpty={(d) => d.items.length === 0} empty="Chưa có yêu cầu báo giá nào">
          {(data) => (
            <ul className="divide-y rounded-lg border bg-card">
              {data.items.map((r) => {
                const myBid = r.bids?.[0]
                const isOpen = OPEN_FOR_BID_CHANGE.includes(r.status)
                const canBid = !myBid && isOpen
                const canWithdraw =
                  Boolean(myBid) && myBid?.status === BidStatus.SUBMITTED && isOpen
                const isConfirmingWithdraw = myBid && confirmWithdrawId === myBid.id

                return (
                  <li key={r.id} className="flex flex-wrap items-center gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{r.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {r.quantity.toLocaleString('vi-VN')} bản · cần trước {formatDate(r.requiredDate)}
                        {r.artwork && ` · mẫu "${r.artwork.title}"`}
                      </p>
                      {myBid && (
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                          <span>
                            Bạn đã chào {formatVnd(myBid.unitPrice)}/bản · nhận{' '}
                            {myBid.offeredQuantity.toLocaleString('vi-VN')} bản
                          </span>
                          <StatusBadge status={myBid.status} />
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={r.status} />
                      {canBid && <BidFormDialog rfq={r} />}
                      {canWithdraw && myBid && (
                        isConfirmingWithdraw ? (
                          <div className="flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={withdraw.isPending}
                              onClick={() => void handleWithdraw(myBid.id)}
                            >
                              Xác nhận rút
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
          )}
        </QueryState>
      ) : (
        <QueryState
          query={myBids}
          isEmpty={(d) => d.length === 0}
          empty="Xưởng chưa gửi báo giá nào"
        >
          {(bids) => (
            <ul className="divide-y rounded-lg border bg-card">
              {bids.map((b) => {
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
                      {allocation && rfqStatus === RfqStatus.ACCEPTED && (
                        <p className="text-xs text-muted-foreground">
                          Chờ khách hàng bấm “Bắt đầu sản xuất” để cập nhật tiến độ thực hiện.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={b.status} />
                      {canStartProduction && allocation && (
                        <Button
                          size="sm"
                          disabled={updateAllocation.isPending}
                          onClick={() =>
                            void handleAllocationProgress(
                              allocation.id,
                              AllocationStatus.IN_PRODUCTION,
                            )
                          }
                        >
                          <Play className="size-3.5" aria-hidden="true" />
                          Bắt đầu sản xuất
                        </Button>
                      )}
                      {canCompleteProduction && allocation && (
                        <Button
                          size="sm"
                          disabled={updateAllocation.isPending}
                          onClick={() =>
                            void handleAllocationProgress(
                              allocation.id,
                              AllocationStatus.COMPLETED,
                            )
                          }
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Báo hoàn thành
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </QueryState>
      )}
    </>
  )
}
