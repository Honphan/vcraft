import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { useInvitedRfqs } from '@/features/rfqs/hooks'
import { formatDate, formatVnd } from '@/lib/format'
import { RfqStatus } from '@/types/enums'
import { BidFormDialog } from '../components/BidFormDialog'

export default function InvitationsPage() {
  const rfqs = useInvitedRfqs({ limit: 50 })

  return (
    <>
      <PageHeader title="Yêu cầu báo giá" description="Các đơn mua sỉ mà ban quản lý gửi tới xưởng của bạn" />
      <QueryState query={rfqs} isEmpty={(d) => d.items.length === 0} empty="Chưa có yêu cầu báo giá nào">
        {(data) => (
          <ul className="divide-y rounded-lg border">
            {data.items.map((r) => {
              const myBid = r.bids?.[0]
              const canBid = !myBid && (r.status === RfqStatus.SENT || r.status === RfqStatus.BIDDING)
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {r.quantity.toLocaleString('vi-VN')} bản · cần trước {formatDate(r.requiredDate)}
                      {r.artwork && ` · mẫu "${r.artwork.title}"`}
                    </p>
                    {myBid && (
                      <p className="mt-1 text-sm">
                        Bạn đã chào {formatVnd(myBid.unitPrice)}/bản · <StatusBadge status={myBid.status} />
                      </p>
                    )}
                  </div>
                  <StatusBadge status={r.status} />
                  {canBid && <BidFormDialog rfq={r} />}
                </li>
              )
            })}
          </ul>
        )}
      </QueryState>
    </>
  )
}
