import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAdminWorkshops, useReviewWorkshop } from '@/features/workshops/hooks'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { LABELS, WorkshopApproval } from '@/types/enums'

const TABS = [WorkshopApproval.PENDING, WorkshopApproval.APPROVED, WorkshopApproval.REJECTED]

export default function WorkshopApprovalsPage() {
  const [tab, setTab] = useState<WorkshopApproval>(WorkshopApproval.PENDING)
  const workshops = useAdminWorkshops({ approvalStatus: tab, limit: 50 })
  const review = useReviewWorkshop()

  const decide = (id: string, status: WorkshopApproval) =>
    review.mutateAsync({ id, status }).then(
      () => toast.success(status === WorkshopApproval.APPROVED ? 'Đã duyệt xưởng' : 'Đã từ chối'),
      (err) => toast.error(getErrorMessage(err)),
    )

  return (
    <>
      <PageHeader
        title="Kiểm duyệt xưởng"
        description="Xác minh đúng hộ trong làng trước khi cho trưng bày, tránh hàng nhái trà trộn"
      />
      <div role="tablist" className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn('rounded-full border px-4 py-1.5 text-sm', tab === t && 'border-primary bg-primary/10 text-primary')}
          >
            {LABELS[t]}
          </button>
        ))}
      </div>
      <QueryState query={workshops} isEmpty={(d) => d.items.length === 0} empty="Không có xưởng nào">
        {(data) => (
          <ul className="divide-y rounded-lg border">
            {data.items.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{w.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {w.owner?.fullName} · {w.owner?.email} · đăng ký {formatDate(w.createdAt)}
                  </p>
                  {w.address && <p className="text-sm text-muted-foreground">{w.address}</p>}
                </div>
                <StatusBadge status={w.approvalStatus} />
                {w.approvalStatus === WorkshopApproval.PENDING && (
                  <div className="flex gap-2">
                    <Button size="sm" disabled={review.isPending} onClick={() => decide(w.id, WorkshopApproval.APPROVED)}>
                      Duyệt
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={review.isPending}
                      onClick={() => decide(w.id, WorkshopApproval.REJECTED)}
                    >
                      Từ chối
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </>
  )
}
