import { AlertCircle, CheckCircle2, Loader2, Play, Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { AdminAcceptedBidsResponse } from '@/features/rfqs/api'
import {
  useAdminAcceptedBids,
  useAdminAllocateBids,
  useAdminAllocateWorkshops,
  useChangeRfqStatus,
  useCompleteRfq,
  useRfq,
  useRfqAllocations,
} from '@/features/rfqs/hooks'
import { getErrorMessage } from '@/lib/api-client'
import { AllocationStatus, RfqStatus } from '@/types/enums'

function buildEqualSplit(accepted: AdminAcceptedBidsResponse): Record<string, string> {
  let remaining = accepted.quantity
  const result: Record<string, string> = {}
  accepted.bids.forEach((bid, index) => {
    const bidsLeft = accepted.bids.length - index
    const fairShare = Math.ceil(remaining / bidsLeft)
    const minReservedForRest = bidsLeft - 1
    const qty = Math.max(
      1,
      Math.min(bid.offeredQuantity, Math.max(1, remaining - minReservedForRest), fairShare),
    )
    result[bid.id] = String(qty)
    remaining = Math.max(0, remaining - qty)
  })
  // Phân bổ phần còn dư (nếu các báo giá phía sau có năng lực thấp hơn mức chia đều)
  for (const bid of accepted.bids) {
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

function AllocationEditor({ accepted }: { accepted: AdminAcceptedBidsResponse }) {
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    buildEqualSplit(accepted),
  )
  const [actionError, setActionError] = useState<string | null>(null)
  const allocateBids = useAdminAllocateBids(accepted.id)
  const allocateWorkshops = useAdminAllocateWorkshops(accepted.id)
  const isSavingAssigned = allocateBids.isPending
  const isAllocatingAndStarting = allocateWorkshops.isPending
  const isPending = isSavingAssigned || isAllocatingAndStarting

  const rows = accepted.bids.map((bid) => {
    const raw = quantities[bid.id] ?? ''
    const parsed = Number.parseInt(raw, 10)
    const valid = Number.isInteger(parsed) && parsed >= 1 && parsed <= bid.offeredQuantity
    return { bid, raw, parsed: Number.isNaN(parsed) ? 0 : parsed, valid }
  })

  const totalAllocated = rows.reduce((sum, r) => sum + Math.max(0, r.parsed), 0)
  const remaining = accepted.quantity - totalAllocated
  const hasInvalid = rows.some((r) => !r.valid)
  const canSubmit = rows.length > 0 && !hasInvalid && totalAllocated === accepted.quantity

  async function handleSaveAssigned() {
    if (!canSubmit) return
    setActionError(null)
    try {
      await allocateBids.mutateAsync({
        version: accepted.version,
        items: rows.map((r) => ({ bidId: r.bid.id, allocatedQuantity: r.parsed })),
      })
      toast.success('Đã lưu phân bổ sản lượng cho các xưởng')
    } catch (err) {
      const message = getErrorMessage(err)
      setActionError(message)
      toast.error(message)
    }
  }

  async function handleAllocateAndStart() {
    if (!canSubmit) return
    setActionError(null)
    try {
      await allocateWorkshops.mutateAsync({
        version: accepted.version,
        items: rows.map((r) => ({ workshopId: r.bid.workshopId, allocatedQuantity: r.parsed })),
      })
      toast.success('Đã phân bổ sản lượng và chuyển đơn sang đang sản xuất')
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
              <th className="p-3">Mã báo giá</th>
              <th className="p-3">Mã xưởng</th>
              <th className="p-3">Năng lực chào tối đa</th>
              <th className="w-44 p-3">Sản lượng phân bổ</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(({ bid, raw, valid }) => (
              <tr key={bid.id}>
                <td className="p-3 font-mono text-xs">{bid.id}</td>
                <td className="p-3 font-mono text-xs">{bid.workshopId}</td>
                <td className="p-3 tabular-nums">{bid.offeredQuantity.toLocaleString('vi-VN')} bản</td>
                <td className="p-3">
                  <Input
                    type="number"
                    min={1}
                    max={bid.offeredQuantity}
                    inputMode="numeric"
                    disabled={isPending}
                    aria-label={`Sản lượng phân bổ cho báo giá ${bid.id}`}
                    value={raw}
                    onChange={(e) =>
                      setQuantities((prev) => ({ ...prev, [bid.id]: e.target.value }))
                    }
                    className="h-8 w-28 tabular-nums"
                  />
                  {!valid && (
                    <p className="mt-1 text-xs text-destructive">
                      Nhập từ 1 đến {bid.offeredQuantity.toLocaleString('vi-VN')}
                    </p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-frame-border bg-paper-card p-4">
        <p className="text-sm">
          Tổng phân bổ:{' '}
          <strong className="tabular-nums">
            {totalAllocated.toLocaleString('vi-VN')} / {accepted.quantity.toLocaleString('vi-VN')}
          </strong>{' '}
          bản{' '}
          {remaining === 0 ? (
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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!canSubmit || isPending}
            aria-busy={isSavingAssigned}
            onClick={() => void handleSaveAssigned()}
          >
            {isSavingAssigned ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            {isSavingAssigned ? 'Đang lưu phân bổ…' : 'Lưu phân bổ'}
          </Button>
          <Button
            type="button"
            disabled={!canSubmit || isPending}
            aria-busy={isAllocatingAndStarting}
            onClick={() => void handleAllocateAndStart()}
          >
            {isAllocatingAndStarting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="size-4" aria-hidden="true" />
            )}
            {isAllocatingAndStarting ? 'Đang phân bổ…' : 'Phân bổ & bắt đầu sản xuất'}
          </Button>
        </div>
      </div>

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

/** Trang Ban quản lý điều phối & phân bổ sản lượng đơn sỉ (RFQ) cho nhiều xưởng. */
export default function RfqAllocationsPage() {
  const { id: routeId = '' } = useParams()
  const navigate = useNavigate()
  const [inputId, setInputId] = useState(routeId)
  const [actionError, setActionError] = useState<string | null>(null)

  const rfq = useRfq(routeId, Boolean(routeId))
  const accepted = useAdminAcceptedBids(routeId, Boolean(routeId))
  const allocations = useRfqAllocations(routeId, Boolean(routeId))
  const changeStatus = useChangeRfqStatus(routeId)
  const completeRfq = useCompleteRfq(routeId)

  const isStarting = changeStatus.isPending
  const isCompleting = completeRfq.isPending
  const isActionPending = isStarting || isCompleting

  function handleLookup(e: React.FormEvent) {
    e.preventDefault()
    const cleaned = inputId.trim()
    if (!cleaned) return
    setActionError(null)
    navigate(`/admin/rfqs/${encodeURIComponent(cleaned)}`)
  }

  function runStatusAction(p: Promise<unknown>, ok: string) {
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

  const allocationItems = allocations.data ?? []
  const alreadyAllocated =
    allocationItems.length > 0 ||
    Boolean(accepted.data?.bids.some((bid) => bid.allocation !== null))
  const allCompleted =
    allocationItems.length > 0 &&
    allocationItems.every((a) => a.status === AllocationStatus.COMPLETED)

  return (
    <>
      <PageHeader
        title="Điều phối đơn sỉ (RFQ)"
        description="Phân bổ sản lượng cho các báo giá khách hàng đã chấp nhận và xác nhận hoàn thành đơn"
      />

      <form onSubmit={handleLookup} className="mb-6 flex max-w-xl flex-wrap gap-2">
        <Input
          value={inputId}
          onChange={(e) => setInputId(e.target.value)}
          placeholder="Nhập mã UUID của yêu cầu báo giá (RFQ)…"
          aria-label="Mã UUID yêu cầu báo giá"
          className="min-w-0 flex-1 font-mono text-sm"
        />
        <Button type="submit" variant="outline">
          <Search className="size-4" aria-hidden="true" />
          Tải yêu cầu
        </Button>
      </form>

      {!routeId ? (
        <EmptyState>
          Nhập mã UUID của yêu cầu báo giá ở trạng thái Đã chấp nhận để phân bổ sản lượng cho các xưởng.
        </EmptyState>
      ) : (
        <QueryState query={accepted}>
          {(data) => (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-4">
                <div>
                  <p className="text-xs text-muted-foreground font-mono">RFQ #{data.id}</p>
                  <h2 className="mt-0.5 text-lg font-semibold">
                    {rfq.data?.title ?? 'Yêu cầu báo giá sỉ'}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Tổng số lượng yêu cầu: <strong>{data.quantity.toLocaleString('vi-VN')}</strong> bản ·
                    Phiên bản {data.version}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={data.status} />
                  {data.status === RfqStatus.ACCEPTED && alreadyAllocated && (
                    <Button
                      size="sm"
                      disabled={isActionPending}
                      aria-busy={isStarting}
                      onClick={() =>
                        void runStatusAction(
                          changeStatus.mutateAsync({
                            version: data.version,
                            status: RfqStatus.IN_PRODUCTION,
                          }),
                          'Đã chuyển đơn sang đang sản xuất',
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
                  {data.status === RfqStatus.IN_PRODUCTION && (
                    <Button
                      size="sm"
                      disabled={isActionPending || !allCompleted}
                      aria-busy={isCompleting}
                      title={
                        allCompleted
                          ? 'Xác nhận đã giao đủ hàng'
                          : 'Chờ toàn bộ xưởng báo hoàn thành trước khi xác nhận giao hàng'
                      }
                      onClick={() =>
                        void runStatusAction(
                          completeRfq.mutateAsync({ version: data.version }),
                          'Đã xác nhận hoàn thành và giao hàng RFQ',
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
                </div>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{actionError}</span>
                </div>
              )}

              {data.status === RfqStatus.ACCEPTED && !alreadyAllocated ? (
                data.bids.length === 0 ? (
                  <EmptyState>Chưa có báo giá nào ở trạng thái đã chấp nhận.</EmptyState>
                ) : (
                  <section className="space-y-3">
                    <h3 className="text-base font-semibold">Chia sản lượng cho các xưởng đã chọn</h3>
                    <AllocationEditor key={`${data.id}-${data.version}`} accepted={data} />
                  </section>
                )
              ) : (
                <section className="space-y-3">
                  <h3 className="text-base font-semibold">Danh sách phân bổ hiện tại</h3>
                  <QueryState
                    query={allocations}
                    isEmpty={(list) => list.length === 0}
                    empty="Đơn hàng chưa có phân bổ sản lượng (chỉ phân bổ được khi RFQ ở trạng thái Đã chấp nhận)."
                  >
                    {(list) => (
                      <div className="overflow-x-auto rounded-lg border bg-card">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50 text-left">
                            <tr>
                              <th className="p-3">Xưởng thực hiện</th>
                              <th className="p-3">Sản lượng giao</th>
                              <th className="p-3">Tiến độ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {list.map((item) => (
                              <tr key={item.id}>
                                <td className="p-3 font-medium">
                                  {item.bid?.workshop?.name ?? item.bidId}
                                </td>
                                <td className="p-3 tabular-nums">
                                  {item.allocatedQuantity.toLocaleString('vi-VN')} bản
                                </td>
                                <td className="p-3">
                                  <StatusBadge status={item.status} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </QueryState>
                </section>
              )}
            </div>
          )}
        </QueryState>
      )}
    </>
  )
}
