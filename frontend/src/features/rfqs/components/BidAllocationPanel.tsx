import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd } from '@/lib/format'
import type { Bid, Rfq } from '@/types/api'
import { BidStatus, RfqStatus } from '@/types/enums'
import { useAcceptRfqBids } from '../hooks'

interface BidAllocationPanelProps {
  rfq: Rfq
  bids: Bid[]
}

/** Bảng so sánh báo giá và cho phép Buyer chọn một hoặc nhiều xưởng + chia số lượng sản xuất. */
export function BidAllocationPanel({ rfq, bids }: BidAllocationPanelProps) {
  const canAllocate = rfq.status === RfqStatus.BIDDING
  const accept = useAcceptRfqBids(rfq.id)
  const [allocations, setAllocations] = useState<Record<string, string>>({})

  const submittedBids = bids.filter((b) => b.status === BidStatus.SUBMITTED)
  const submittedById = new Map(submittedBids.map((b) => [b.id, b]))

  const selectedEntries = Object.entries(allocations)
    .filter(([bidId]) => submittedById.has(bidId))
    .map(([bidId, rawQty]) => {
      const bid = submittedById.get(bidId)!
      const parsed = Number.parseInt(rawQty, 10)
      const valid = Number.isInteger(parsed) && parsed >= 1 && parsed <= bid.offeredQuantity
      return { bid, rawQty, quantity: Number.isNaN(parsed) ? 0 : parsed, valid }
    })

  const allocatedTotal = selectedEntries.reduce((sum, entry) => sum + Math.max(0, entry.quantity), 0)
  const remaining = rfq.quantity - allocatedTotal
  const estimatedCost = selectedEntries.reduce(
    (sum, entry) => sum + Math.max(0, entry.quantity) * Number(entry.bid.unitPrice),
    0,
  )
  const hasInvalidItem = selectedEntries.some((entry) => !entry.valid)
  const canSubmit =
    canAllocate &&
    selectedEntries.length > 0 &&
    !hasInvalidItem &&
    allocatedTotal === rfq.quantity

  function toggleBid(bid: Bid) {
    setAllocations((prev) => {
      if (bid.id in prev) {
        const next = { ...prev }
        delete next[bid.id]
        return next
      }
      const currentTotal = Object.entries(prev).reduce((sum, [id, raw]) => {
        if (!submittedById.has(id)) return sum
        const n = Number.parseInt(raw, 10)
        return sum + (Number.isInteger(n) && n > 0 ? n : 0)
      }, 0)
      const suggest = Math.max(1, Math.min(bid.offeredQuantity, Math.max(1, rfq.quantity - currentTotal)))
      return { ...prev, [bid.id]: String(suggest) }
    })
  }

  function updateQuantity(bidId: string, value: string) {
    setAllocations((prev) => ({ ...prev, [bidId]: value }))
  }

  async function handleAccept() {
    if (!canSubmit) return
    try {
      await accept.mutateAsync({
        version: rfq.version,
        items: selectedEntries.map((entry) => ({
          bidId: entry.bid.id,
          allocatedQuantity: entry.quantity,
        })),
      })
      setAllocations({})
      toast.success('Đã chấp nhận báo giá và phân bổ sản lượng cho các xưởng')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              {canAllocate && <th className="w-10 p-3">Chọn</th>}
              <th className="p-3">Xưởng</th>
              <th className="p-3">Đơn giá</th>
              <th className="p-3">Nhận tối đa</th>
              <th className="p-3">Thời gian</th>
              <th className="p-3">Trạng thái</th>
              {canAllocate && <th className="w-40 p-3">Phân bổ (bản)</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {bids.map((b) => {
              const selectable = canAllocate && b.status === BidStatus.SUBMITTED
              const isSelected = selectable && b.id in allocations
              const rawQty = allocations[b.id] ?? ''
              const parsed = Number.parseInt(rawQty, 10)
              const qtyError =
                isSelected && (!Number.isInteger(parsed) || parsed < 1 || parsed > b.offeredQuantity)

              return (
                <tr key={b.id} className={isSelected ? 'bg-primary-soft/35' : undefined}>
                  {canAllocate && (
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={`Chọn báo giá của ${b.workshop?.name ?? 'xưởng'}`}
                        disabled={!selectable}
                        checked={isSelected}
                        onChange={() => toggleBid(b)}
                        className="accent-primary"
                      />
                    </td>
                  )}
                  <td className="p-3">
                    <p className="font-medium">{b.workshop?.name ?? 'Xưởng nghệ nhân'}</p>
                    {b.message && <p className="mt-0.5 text-xs text-muted-foreground">{b.message}</p>}
                  </td>
                  <td className="p-3 tabular-nums">{formatVnd(b.unitPrice)}</td>
                  <td className="p-3 tabular-nums">{b.offeredQuantity.toLocaleString('vi-VN')}</td>
                  <td className="p-3">{b.leadDays} ngày</td>
                  <td className="p-3">
                    <StatusBadge status={b.status} />
                  </td>
                  {canAllocate && (
                    <td className="p-3">
                      {isSelected ? (
                        <div>
                          <Input
                            type="number"
                            min={1}
                            max={b.offeredQuantity}
                            inputMode="numeric"
                            aria-label={`Số lượng phân bổ cho ${b.workshop?.name ?? 'xưởng'}`}
                            value={rawQty}
                            onChange={(e) => updateQuantity(b.id, e.target.value)}
                            className="h-8 w-28 tabular-nums"
                          />
                          {qtyError && (
                            <p className="mt-1 text-xs text-destructive">
                              Nhập từ 1 đến {b.offeredQuantity.toLocaleString('vi-VN')}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {canAllocate && submittedBids.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-frame-border bg-paper-card p-4">
          <div className="space-y-1 text-sm">
            <p>
              Đã phân bổ:{' '}
              <strong className="tabular-nums">
                {allocatedTotal.toLocaleString('vi-VN')} / {rfq.quantity.toLocaleString('vi-VN')}
              </strong>{' '}
              bản{' '}
              {remaining === 0 ? (
                <span className="font-medium text-cham">(Khớp số lượng yêu cầu)</span>
              ) : remaining > 0 ? (
                <span className="text-muted-foreground">
                  (Còn thiếu {remaining.toLocaleString('vi-VN')} bản)
                </span>
              ) : (
                <span className="font-medium text-destructive">
                  (Vượt {Math.abs(remaining).toLocaleString('vi-VN')} bản)
                </span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              Ước tính tổng chi phí:{' '}
              <strong className="text-foreground tabular-nums">{formatVnd(estimatedCost)}</strong>
            </p>
          </div>

          <Button
            type="button"
            disabled={!canSubmit || accept.isPending}
            onClick={() => void handleAccept()}
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {accept.isPending ? 'Đang xác nhận…' : 'Chấp nhận & phân bổ đơn'}
          </Button>
        </div>
      )}
    </div>
  )
}
