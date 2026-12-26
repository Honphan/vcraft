import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, formatVnd } from '@/lib/format'
import type { Bid, Rfq } from '@/types/api'
import { AllocationStatus, BidStatus, RfqStatus } from '@/types/enums'
import type { RfqAllocationItem } from '../api'
import { useSaveRfqSelection } from '../hooks'

interface BidAllocationPanelProps {
  rfq: Rfq
  bids: Bid[]
  allocations?: RfqAllocationItem[]
  /** Chỉ cho phép chỉnh sửa phân bổ trên RFQ ACCEPTED khi danh sách phân bổ đã tải thành công. */
  allocationsReady?: boolean
  allocationsError?: boolean
  allocationsLoading?: boolean
  onRetryAllocations?: () => void
  /** Báo cho trang cha khi phân bổ đang sửa khác với phân bổ đã lưu. */
  onDirtyChange?: (dirty: boolean) => void
}

const POSITIVE_INTEGER_RE = /^[1-9]\d*$/
const MAX_ALLOCATED_QUANTITY = 2_147_483_647

/** Chỉ chấp nhận chuỗi số nguyên dương, không cắt phần thập phân như parseInt(). */
function parseStrictPositiveInt(raw: string): number | null {
  const trimmed = raw.trim()
  if (!POSITIVE_INTEGER_RE.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isSafeInteger(value) && value <= MAX_ALLOCATED_QUANTITY ? value : null
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Nếu bắt đầu hôm nay thì xưởng làm xong trễ bao nhiêu ngày so với ngày cần hàng. */
function daysLate(leadDays: number, requiredDate: string | null): number {
  if (!requiredDate) return 0
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, leadDays - Math.floor((Date.parse(requiredDate.slice(0, 10)) - today) / DAY_MS))
}

function buildInitialQuantities(
  rfq: Rfq,
  bids: Bid[],
  allocations: RfqAllocationItem[],
  allocationsReady: boolean,
): Record<string, string> {
  if (rfq.status !== RfqStatus.ACCEPTED || !allocationsReady) return {}

  if (allocations.length > 0) {
    return Object.fromEntries(allocations.map((item) => [item.bidId, String(item.allocatedQuantity)]))
  }

  // Trường hợp RFQ đã được chấp nhận qua luồng tách bước nhưng chưa có phân bổ -> gợi ý chia đều
  const acceptedBids = bids.filter((b) => b.status === BidStatus.ACCEPTED)
  if (acceptedBids.length === 0) return {}

  let remaining = rfq.quantity
  const result: Record<string, string> = {}
  acceptedBids.forEach((bid, index) => {
    const bidsLeft = acceptedBids.length - index
    const fairShare = Math.ceil(remaining / bidsLeft)
    const minReservedForRest = bidsLeft - 1
    const qty = Math.max(
      1,
      Math.min(bid.offeredQuantity, Math.max(1, remaining - minReservedForRest), fairShare),
    )
    result[bid.id] = String(qty)
    remaining = Math.max(0, remaining - qty)
  })
  for (const bid of acceptedBids) {
    if (remaining <= 0) break
    const current = Number(result[bid.id] ?? 0)
    const slack = bid.offeredQuantity - current
    if (slack > 0) {
      const add = Math.min(slack, remaining)
      result[bid.id] = String(current + add)
      remaining -= add
    }
  }
  return result
}

/**
 * Bảng so sánh báo giá và phân bổ sản lượng, dùng cho khách (chủ yêu cầu) và ban quản lý.
 * Lưu bằng `PUT /api/rfqs/:id/selection`:
 * - Khi RFQ ở trạng thái BIDDING: chọn báo giá SUBMITTED và nhập số lượng nguyên dương cho từng xưởng.
 * - Khi RFQ ở trạng thái ACCEPTED (chưa bắt đầu sản xuất): cho phép chỉnh sửa lựa chọn & phân bổ.
 */
export function BidAllocationPanel({
  rfq,
  bids,
  allocations = [],
  allocationsReady = true,
  allocationsError = false,
  allocationsLoading = false,
  onRetryAllocations,
  onDirtyChange,
}: BidAllocationPanelProps) {
  const isFirstSelection = rfq.status === RfqStatus.BIDDING
  const isAcceptedLocked = rfq.status === RfqStatus.ACCEPTED && !allocationsReady
  const canEditAccepted =
    rfq.status === RfqStatus.ACCEPTED &&
    allocationsReady &&
    allocations.every((item) => item.status === AllocationStatus.ASSIGNED)
  const canSelect = isFirstSelection || canEditAccepted

  const saveSelection = useSaveRfqSelection(rfq.id)
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    buildInitialQuantities(rfq, bids, allocations, allocationsReady),
  )
  const [actionError, setActionError] = useState<string | null>(null)

  const eligibleBids = bids.filter((b) =>
    isFirstSelection
      ? b.status === BidStatus.SUBMITTED
      : canEditAccepted
        ? b.status === BidStatus.ACCEPTED || b.status === BidStatus.REJECTED
        : false,
  )
  const eligibleById = new Map(eligibleBids.map((b) => [b.id, b]))

  const selectedEntries = Object.entries(quantities)
    .filter(([bidId]) => eligibleById.has(bidId))
    .map(([bidId, raw]) => {
      const bid = eligibleById.get(bidId)!
      const parsed = parseStrictPositiveInt(raw)
      const valid = parsed !== null && parsed <= bid.offeredQuantity
      return { bid, raw, parsed, valid }
    })

  const totalAllocated = selectedEntries.reduce((sum, entry) => sum + (entry.parsed ?? 0), 0)
  const remaining = rfq.quantity - totalAllocated
  const totalCost = selectedEntries.reduce((sum, entry) => sum + Number(entry.bid.unitPrice) * (entry.parsed ?? 0), 0)
  const showLate = rfq.status === RfqStatus.BIDDING || rfq.status === RfqStatus.ACCEPTED
  const hasInvalid = selectedEntries.some((entry) => !entry.valid)
  const canSubmit =
    canSelect && selectedEntries.length > 0 && !hasInvalid && totalAllocated === rfq.quantity

  const saved = new Map(allocations.map((item) => [item.bidId, item.allocatedQuantity]))
  const dirty =
    canEditAccepted &&
    (selectedEntries.length !== saved.size ||
      selectedEntries.some((entry) => saved.get(entry.bid.id) !== entry.parsed))

  useEffect(() => {
    onDirtyChange?.(dirty)
    return () => onDirtyChange?.(false)
  }, [dirty, onDirtyChange])

  function toggleBid(bid: Bid) {
    setActionError(null)
    setQuantities((prev) => {
      if (bid.id in prev) {
        const next = { ...prev }
        delete next[bid.id]
        return next
      }
      const suggested = Math.min(bid.offeredQuantity, Math.max(1, remaining))
      return { ...prev, [bid.id]: String(suggested) }
    })
  }

  function updateQuantity(bidId: string, raw: string) {
    setActionError(null)
    setQuantities((prev) => ({ ...prev, [bidId]: raw }))
  }

  async function handleSaveSelection() {
    if (!canSubmit) return
    setActionError(null)
    try {
      await saveSelection.mutateAsync({
        version: rfq.version,
        items: selectedEntries.map((entry) => ({
          bidId: entry.bid.id,
          allocatedQuantity: entry.parsed!,
        })),
      })
      toast.success(
        isFirstSelection
          ? 'Đã chấp nhận báo giá và lưu phân bổ sản lượng cho các xưởng'
          : 'Đã cập nhật lựa chọn báo giá và phân bổ sản lượng',
      )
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
              {canSelect && <th className="w-10 p-3">Chọn</th>}
              <th className="p-3">Xưởng</th>
              <th className="p-3">Đơn giá</th>
              <th className="p-3">Năng lực nhận tối đa</th>
              <th className="p-3">Thời gian</th>
              {canSelect && <th className="w-44 p-3">Sản lượng phân bổ</th>}
              <th className="p-3">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {bids.map((b) => {
              const selectable = eligibleById.has(b.id)
              const isSelected = selectable && b.id in quantities
              const rawQty = quantities[b.id] ?? ''
              const parsedQty = isSelected ? parseStrictPositiveInt(rawQty) : null
              const late = showLate ? daysLate(b.leadDays, rfq.requiredDate) : 0
              const isRowInvalid = isSelected && (parsedQty === null || parsedQty > b.offeredQuantity)

              return (
                <tr key={b.id} className={isSelected ? 'bg-primary-soft/35' : undefined}>
                  {canSelect && (
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={`Chọn báo giá của ${b.workshop?.name ?? 'xưởng'}`}
                        disabled={!selectable || saveSelection.isPending}
                        checked={isSelected}
                        onChange={() => toggleBid(b)}
                        className="accent-primary"
                      />
                    </td>
                  )}
                  <td className="p-3">
                    <p className="font-medium">{b.workshop?.name ?? 'Xưởng nghệ nhân'}</p>
                    {b.workshop?.contactPhone && (
                      <a href={`tel:${b.workshop.contactPhone}`} className="text-xs text-primary hover:underline">
                        {b.workshop.contactPhone}
                      </a>
                    )}
                    {b.message && <p className="mt-0.5 text-xs text-muted-foreground">{b.message}</p>}
                  </td>
                  <td className="p-3 tabular-nums">{formatVnd(b.unitPrice)}</td>
                  <td className="p-3 tabular-nums">{b.offeredQuantity.toLocaleString('vi-VN')} bản</td>
                  <td className="min-w-36 p-3">
                    {b.leadDays} ngày
                    {late > 0 && (
                      <p className="text-xs font-medium text-destructive">
                        Trễ {late.toLocaleString('vi-VN')} ngày so với ngày cần hàng
                      </p>
                    )}
                  </td>
                  {canSelect && (
                    <td className="p-3">
                      {isSelected ? (
                        <div>
                          <Input
                            type="number"
                            min={1}
                            max={b.offeredQuantity}
                            step={1}
                            inputMode="numeric"
                            disabled={saveSelection.isPending}
                            aria-label={`Sản lượng phân bổ cho ${b.workshop?.name ?? 'xưởng'}`}
                            aria-invalid={isRowInvalid}
                            value={rawQty}
                            onChange={(e) => updateQuantity(b.id, e.target.value)}
                            className="h-8 w-28 tabular-nums"
                          />
                          {isRowInvalid ? (
                            <p className="mt-1 text-xs text-destructive">
                              Nhập số nguyên từ 1 đến {b.offeredQuantity.toLocaleString('vi-VN')}
                            </p>
                          ) : (
                            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                              = {formatVnd(Number(b.unitPrice) * (parsedQty ?? 0))}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  )}
                  <td className="p-3">
                    <StatusBadge status={b.status} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {canSelect && eligibleBids.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-frame-border bg-paper-card p-4">
          <div className="space-y-1 text-sm">
            <p>
              Đã chọn <strong>{selectedEntries.length}</strong> xưởng · Tổng phân bổ:{' '}
              <strong className="tabular-nums">
                {totalAllocated.toLocaleString('vi-VN')} / {rfq.quantity.toLocaleString('vi-VN')}
              </strong>{' '}
              bản{' '}
              {hasInvalid ? (
                <span className="font-medium text-destructive">
                  (Có xưởng nhập số lượng không hợp lệ)
                </span>
              ) : remaining === 0 && selectedEntries.length > 0 ? (
                <span className="font-medium text-cham">(Khớp tổng số lượng đơn hàng)</span>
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
            {selectedEntries.length > 0 && !hasInvalid && (
              <p>
                Tổng tiền: <strong className="text-primary tabular-nums">{formatVnd(totalCost)}</strong>
                {rfq.requiredDate && (
                  <span className="text-muted-foreground"> · cần hàng trước {formatDate(rfq.requiredDate)}</span>
                )}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {isFirstSelection
                ? 'Chọn một hoặc nhiều xưởng và nhập số lượng nguyên dương sao cho tổng bằng đúng số lượng yêu cầu.'
                : 'Bạn có thể điều chỉnh lại lựa chọn và sản lượng phân bổ trước khi bấm “Bắt đầu sản xuất”.'}
            </p>
          </div>

          <Button
            type="button"
            disabled={!canSubmit || saveSelection.isPending}
            aria-busy={saveSelection.isPending}
            onClick={() => void handleSaveSelection()}
          >
            {saveSelection.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {saveSelection.isPending
              ? isFirstSelection
                ? 'Đang lưu phân bổ…'
                : 'Đang cập nhật phân bổ…'
              : isFirstSelection
                ? 'Lưu lựa chọn & phân bổ'
                : 'Cập nhật phân bổ'}
          </Button>
        </div>
      )}

      {isAcceptedLocked &&
        (allocationsError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Không thể tải dữ liệu phân bổ hiện tại nên đã tạm khóa chỉnh sửa để tránh ghi đè dữ
                liệu cũ. Vui lòng thử tải lại.
              </span>
            </div>
            {onRetryAllocations && (
              <Button type="button" size="sm" variant="outline" onClick={onRetryAllocations}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Thử tải lại phân bổ
              </Button>
            )}
          </div>
        ) : allocationsLoading ? (
          <p className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Đang tải phân bổ hiện tại… Chức năng chỉnh sửa phân bổ sẽ mở sau khi tải xong.
          </p>
        ) : null)}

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
