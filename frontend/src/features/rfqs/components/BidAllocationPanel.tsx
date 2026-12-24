import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd } from '@/lib/format'
import type { Bid, Rfq } from '@/types/api'
import { BidStatus, RfqStatus } from '@/types/enums'
import { useAcceptRfqBids } from '../hooks'

interface BidAllocationPanelProps {
  rfq: Rfq
  bids: Bid[]
}

/**
 * Bảng so sánh báo giá cho Buyer chọn một hoặc nhiều xưởng đạt yêu cầu.
 * Theo hợp đồng API mới: Buyer chỉ gửi `{ version, bidIds }`;
 * Ban quản lý (Admin) sẽ phân bổ sản lượng cụ thể cho từng xưởng ở bước tiếp theo.
 */
export function BidAllocationPanel({ rfq, bids }: BidAllocationPanelProps) {
  const canAccept = rfq.status === RfqStatus.BIDDING
  const accept = useAcceptRfqBids(rfq.id)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [actionError, setActionError] = useState<string | null>(null)

  const submittedBids = bids.filter((b) => b.status === BidStatus.SUBMITTED)
  const submittedById = new Map(submittedBids.map((b) => [b.id, b]))
  const activeSelected = selectedIds
    .filter((id) => submittedById.has(id))
    .map((id) => submittedById.get(id)!)

  const totalCapacity = activeSelected.reduce((sum, bid) => sum + bid.offeredQuantity, 0)
  const missingCapacity = Math.max(0, rfq.quantity - totalCapacity)
  const tooManyBids = activeSelected.length > rfq.quantity
  const canSubmit =
    canAccept &&
    activeSelected.length > 0 &&
    !tooManyBids &&
    totalCapacity >= rfq.quantity

  function toggleBid(bidId: string) {
    setSelectedIds((prev) =>
      prev.includes(bidId) ? prev.filter((item) => item !== bidId) : [...prev, bidId],
    )
  }

  async function handleAccept() {
    if (!canSubmit) return
    setActionError(null)
    try {
      await accept.mutateAsync({
        version: rfq.version,
        bidIds: activeSelected.map((b) => b.id),
      })
      setSelectedIds([])
      toast.success('Đã chấp nhận báo giá. Ban quản lý sẽ phân bổ sản lượng tới các xưởng đã chọn.')
    } catch (err) {
      const message = getErrorMessage(err)
      setActionError(message)
      toast.error(message)
    }
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              {canAccept && <th className="w-10 p-3">Chọn</th>}
              <th className="p-3">Xưởng</th>
              <th className="p-3">Đơn giá</th>
              <th className="p-3">Năng lực nhận tối đa</th>
              <th className="p-3">Thời gian</th>
              <th className="p-3">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {bids.map((b) => {
              const selectable = canAccept && b.status === BidStatus.SUBMITTED
              const isSelected = selectable && selectedIds.includes(b.id)

              return (
                <tr key={b.id} className={isSelected ? 'bg-primary-soft/35' : undefined}>
                  {canAccept && (
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={`Chọn báo giá của ${b.workshop?.name ?? 'xưởng'}`}
                        disabled={!selectable}
                        checked={isSelected}
                        onChange={() => toggleBid(b.id)}
                        className="accent-primary"
                      />
                    </td>
                  )}
                  <td className="p-3">
                    <p className="font-medium">{b.workshop?.name ?? 'Xưởng nghệ nhân'}</p>
                    {b.message && <p className="mt-0.5 text-xs text-muted-foreground">{b.message}</p>}
                  </td>
                  <td className="p-3 tabular-nums">{formatVnd(b.unitPrice)}</td>
                  <td className="p-3 tabular-nums">{b.offeredQuantity.toLocaleString('vi-VN')} bản</td>
                  <td className="p-3">{b.leadDays} ngày</td>
                  <td className="p-3">
                    <StatusBadge status={b.status} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {canAccept && submittedBids.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-frame-border bg-paper-card p-4">
          <div className="space-y-1 text-sm">
            <p>
              Đã chọn <strong>{activeSelected.length}</strong> xưởng · Tổng năng lực:{' '}
              <strong className="tabular-nums">
                {totalCapacity.toLocaleString('vi-VN')} / {rfq.quantity.toLocaleString('vi-VN')}
              </strong>{' '}
              bản{' '}
              {tooManyBids ? (
                <span className="font-medium text-destructive">
                  (Số xưởng chọn vượt quá số lượng đơn hàng)
                </span>
              ) : missingCapacity === 0 && activeSelected.length > 0 ? (
                <span className="font-medium text-cham">(Đủ năng lực đáp ứng)</span>
              ) : (
                <span className="text-muted-foreground">
                  (Cần thêm tối thiểu {missingCapacity.toLocaleString('vi-VN')} bản năng lực)
                </span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              Sau khi bạn chấp nhận, Ban quản lý làng nghề sẽ chia số lượng sản xuất cụ thể cho từng xưởng đã chọn.
            </p>
          </div>

          <Button
            type="button"
            disabled={!canSubmit || accept.isPending}
            aria-busy={accept.isPending}
            onClick={() => void handleAccept()}
          >
            {accept.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {accept.isPending ? 'Đang xác nhận…' : 'Chấp nhận báo giá đã chọn'}
          </Button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}
    </div>
  )
}
