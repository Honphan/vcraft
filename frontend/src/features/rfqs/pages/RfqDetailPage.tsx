import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Bid, Rfq } from '@/types/api'
import { rfqsApi } from '../api'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, formatVnd } from '@/lib/format'
import { RfqStatus } from '@/types/enums'
import { RfqStatusSteps } from '../components/RfqStatusSteps'
import { rfqKeys, useChangeRfqStatus, useRfq, useRfqBids, useSendRfq } from '../hooks'

/** Khớp với RFQ_TRANSITIONS ở backend: chỉ huỷ được trước khi vào sản xuất */
const CANCELLABLE: RfqStatus[] = [RfqStatus.DRAFT, RfqStatus.SENT, RfqStatus.BIDDING, RfqStatus.ACCEPTED]

export default function RfqDetailPage() {
  const { id = '' } = useParams()
  const rfq = useRfq(id)
  const bids = useRfqBids(id, Boolean(rfq.data && rfq.data.status !== RfqStatus.DRAFT))
  const send = useSendRfq(id)
  const changeStatus = useChangeRfqStatus(id)

  const run = (p: Promise<unknown>, ok: string) =>
    p.then(
      () => toast.success(ok),
      (err) => toast.error(getErrorMessage(err)),
    )

  return (
    <QueryState query={rfq}>
      {(r) => (
        <>
          <PageHeader
            title={r.title}
            description={`${r.quantity.toLocaleString('vi-VN')} bản · cần trước ${formatDate(r.requiredDate)}`}
            actions={
              <>
                {r.status === RfqStatus.DRAFT && (
                  <Button
                    disabled={send.isPending}
                    onClick={() => run(send.mutateAsync({ version: r.version }), 'Đã gửi tới các xưởng')}
                  >
                    Gửi tới các xưởng
                  </Button>
                )}
                {CANCELLABLE.includes(r.status) && (
                  <Button
                    variant="destructive"
                    disabled={changeStatus.isPending}
                    onClick={() =>
                      run(changeStatus.mutateAsync({ version: r.version, status: RfqStatus.CANCELLED }), 'Đã huỷ')
                    }
                  >
                    Huỷ yêu cầu
                  </Button>
                )}
              </>
            }
          />
          <RfqStatusSteps status={r.status} />
          {r.description && <p className="mt-6 max-w-3xl whitespace-pre-line">{r.description}</p>}

          <h2 className="mt-10 mb-4 text-lg font-semibold">Báo giá từ các xưởng</h2>
          {r.status === RfqStatus.DRAFT ? (
            <EmptyState>Gửi yêu cầu để các xưởng bắt đầu chào giá</EmptyState>
          ) : (
            <QueryState query={bids} isEmpty={(d) => d.length === 0} empty="Chưa có xưởng nào chào giá">
              {(items) => <WorkshopSelection key={r.id + '-' + r.version} rfq={r} bids={items} />}
            </QueryState>
          )}
        </>
      )}
    </QueryState>
  )
}

function WorkshopSelection({ rfq, bids }: { rfq: Rfq; bids: Bid[] }) {
  const qc = useQueryClient()
  const change = useChangeRfqStatus(rfq.id)
  const editable = rfq.status === 'BIDDING' || rfq.status === 'ACCEPTED'
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const saved = (b: Bid) => String(b.allocation?.allocatedQuantity ?? '')
  const amount = (b: Bid) => amounts[b.id] ?? saved(b)
  const selected = bids.filter((b) => b.status !== 'WITHDRAWN' && amount(b) !== '')
  const total = selected.reduce((n, b) => n + Number(amount(b)), 0)
  const valid =
    total === rfq.quantity &&
    selected.every((b) => {
      const n = Number(amount(b))
      return Number.isInteger(n) && n > 0 && n <= b.offeredQuantity
    })
  const dirty = bids.some((b) => amount(b) !== saved(b))
  const save = useMutation({
    mutationFn: () =>
      rfqsApi.select(
        rfq.id,
        rfq.version,
        selected.map((b) => ({
          bidId: b.id,
          allocatedQuantity: Number(amount(b)),
        })),
      ),
    onSuccess: () => {
      toast.success('Đã lưu phân bổ. Bạn có thể chỉnh sửa trước khi bắt đầu sản xuất.')
    },
    onError: (err) => {
      toast.error(getErrorMessage(err))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
  const accepted = bids.filter((b) => b.status === 'ACCEPTED')
  const done =
    rfq.status === 'IN_PRODUCTION' && accepted.length > 0 && accepted.every((b) => b.allocation?.status === 'COMPLETED')
  const busy = save.isPending || change.isPending
  const advance = (status: RfqStatus) =>
    change.mutate(
      { version: rfq.version, status },
      {
        onError: (err) => toast.error(getErrorMessage(err)),
        onSuccess: () => toast.success(status === 'DELIVERED' ? 'Đã xác nhận nhận hàng' : 'Đã giao việc cho các xưởng'),
      },
    )
  return (
    <>
      {editable && (
        <p className="mb-3 text-sm text-muted-foreground">
          Nhập số lượng cho xưởng muốn chọn. Để trống nếu bỏ chọn. Khi bắt đầu sản xuất, bạn sẽ không thể đổi xưởng.
        </p>
      )}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              {['Xưởng', 'Đơn giá', 'Nhận làm', 'Thời gian', 'Trạng thái', 'Phân bổ'].map((label) => (
                <th key={label} className="p-3">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {bids.map((b) => (
              <tr key={b.id}>
                <td className="p-3">{b.workshop?.name}</td>
                <td className="p-3">{formatVnd(b.unitPrice)}</td>
                <td className="p-3">{b.offeredQuantity.toLocaleString('vi-VN')}</td>
                <td className="p-3">{b.leadDays} ngày</td>
                <td className="p-3">
                  <StatusBadge status={b.allocation?.status ?? b.status} />
                </td>
                <td className="p-3">
                  {editable && b.status !== 'WITHDRAWN' ? (
                    <input
                      type="number"
                      min={1}
                      max={b.offeredQuantity}
                      step={1}
                      className="w-24 rounded border p-2"
                      aria-label={`Số lượng giao cho ${b.workshop?.name}`}
                      disabled={busy}
                      value={amount(b)}
                      onChange={(e) => setAmounts({ ...amounts, [b.id]: e.target.value })}
                    />
                  ) : (
                    (b.allocation?.allocatedQuantity ?? '—')
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editable && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span aria-live="polite">
            Đã phân bổ {total}/{rfq.quantity} bản
          </span>
          <Button variant="outline" disabled={busy || !valid || !dirty} onClick={() => save.mutate()}>
            Lưu phân bổ
          </Button>
          <Button
            disabled={busy || dirty || !valid || rfq.status !== 'ACCEPTED'}
            onClick={() => advance(RfqStatus.IN_PRODUCTION)}
          >
            Bắt đầu sản xuất
          </Button>
        </div>
      )}
      {done && (
        <Button className="mt-4" disabled={busy} onClick={() => advance(RfqStatus.DELIVERED)}>
          Xác nhận đã nhận hàng
        </Button>
      )}
    </>
  )
}
