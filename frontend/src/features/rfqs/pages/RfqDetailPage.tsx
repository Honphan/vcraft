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
import { useChangeRfqStatus, useRfq, useRfqBids, useSendRfq } from '../hooks'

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
              {(items) => (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-left">
                      <tr>
                        <th className="p-3">Xưởng</th>
                        <th className="p-3">Đơn giá</th>
                        <th className="p-3">Nhận làm</th>
                        <th className="p-3">Thời gian</th>
                        <th className="p-3">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {items.map((b) => (
                        <tr key={b.id}>
                          <td className="p-3">{b.workshop?.name}</td>
                          <td className="p-3">{formatVnd(b.unitPrice)}</td>
                          <td className="p-3">{b.offeredQuantity.toLocaleString('vi-VN')}</td>
                          <td className="p-3">{b.leadDays} ngày</td>
                          <td className="p-3">
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </QueryState>
          )}
          {/* TODO: chọn bid + chia số lượng cho từng xưởng rồi gọi rfqsApi.accept(id, version, items) */}
        </>
      )}
    </QueryState>
  )
}
