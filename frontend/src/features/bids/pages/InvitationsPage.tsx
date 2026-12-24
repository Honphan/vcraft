import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { rfqKeys } from '@/features/rfqs/hooks'
import { bidsApi } from '../api'
import { bidKeys } from '../hooks'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { useInvitedRfqs } from '@/features/rfqs/hooks'
import { formatDate, formatVnd } from '@/lib/format'
import { RfqStatus } from '@/types/enums'
import { BidFormDialog } from '../components/BidFormDialog'

export default function InvitationsPage() {
  const qc = useQueryClient()
  const update = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'withdraw' | 'finish' }) =>
      action === 'withdraw' ? bidsApi.withdraw(id) : bidsApi.finish(id).then(() => undefined),
    onError: (err) => {
      toast.error(getErrorMessage(err))
    },
    onSettled: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: bidKeys.mine }),
        qc.invalidateQueries({ queryKey: rfqKeys.all }),
      ])
    },
  })
  const rfqs = useInvitedRfqs({ limit: 50 })

  return (
    <>
      <PageHeader title="Yêu cầu báo giá" description="Các đơn mua sỉ mà người mua gửi tới xưởng của bạn" />
      <QueryState query={rfqs} isEmpty={(d) => d.items.length === 0} empty="Chưa có yêu cầu báo giá nào">
        {(data) => (
          <ul className="divide-y rounded-lg border">
            {data.items.map((r) => {
              const myBid = r.bids?.[0]
              const open = r.status === RfqStatus.SENT || r.status === RfqStatus.BIDDING
              const canBid = open && (!myBid || myBid.status === 'WITHDRAWN')
              const work = myBid?.allocation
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
                  {open && myBid?.status === 'SUBMITTED' && (
                    <Button
                      variant="outline"
                      disabled={update.isPending}
                      onClick={() => update.mutate({ id: myBid.id, action: 'withdraw' })}
                    >
                      Rút báo giá
                    </Button>
                  )}
                  {work && r.status === 'IN_PRODUCTION' && (
                    <span>
                      {work.allocatedQuantity} bản · <StatusBadge status={work.status} />
                    </span>
                  )}
                  {work?.status === 'IN_PRODUCTION' && r.status === 'IN_PRODUCTION' && (
                    <Button
                      disabled={update.isPending}
                      onClick={() => update.mutate({ id: work.id, action: 'finish' })}
                    >
                      Hoàn thành sản xuất
                    </Button>
                  )}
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
