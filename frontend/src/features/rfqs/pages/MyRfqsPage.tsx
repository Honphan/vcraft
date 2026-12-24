import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { useMyRfqs } from '../hooks'

const MY_RFQS_PAGE_SIZE = 20

export default function MyRfqsPage() {
  const [page, setPage] = useState(1)
  const rfqs = useMyRfqs({ page, limit: MY_RFQS_PAGE_SIZE })

  return (
    <>
      <PageHeader
        title="Yêu cầu báo giá của tôi"
        description="Đặt hàng số lượng lớn, các xưởng trong làng sẽ chào giá"
        actions={
          <Button asChild>
            <Link to="/buyer/rfqs/new">Tạo yêu cầu</Link>
          </Button>
        }
      />
      <QueryState query={rfqs} isEmpty={(d) => d.items.length === 0} empty="Bạn chưa tạo yêu cầu báo giá nào">
        {(data) => {
          const totalPages = Math.max(1, data.meta.totalPages)
          return (
            <div className="space-y-4">
              <ul className="divide-y rounded-lg border">
                {data.items.map((r) => (
                  <li key={r.id}>
                    <Link
                      to={`/buyer/rfqs/${r.id}`}
                      className="flex flex-wrap items-center gap-4 p-4 hover:bg-muted/30"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{r.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {r.quantity.toLocaleString('vi-VN')} bản · cần trước {formatDate(r.requiredDate)} ·{' '}
                          {r._count?.bids ?? 0} báo giá
                        </p>
                      </div>
                      <StatusBadge status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                  <span>
                    Trang <strong className="text-foreground">{page}</strong> / {totalPages} ·{' '}
                    {data.meta.total} yêu cầu
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page <= 1 || rfqs.isFetching}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="size-4" aria-hidden="true" />
                      Trang trước
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page >= totalPages || rfqs.isFetching}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Trang sau
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )
        }}
      </QueryState>
    </>
  )
}
