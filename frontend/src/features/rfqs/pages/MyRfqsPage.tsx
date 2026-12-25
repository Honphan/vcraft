import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { RfqPagination } from '../components/RfqPagination'
import { useMyRfqs } from '../hooks'

const MY_RFQS_PAGE_SIZE = 20

export default function MyRfqsPage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1)

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    setParams(next)
  }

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

              <RfqPagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                total={data.meta.total}
                onPageChange={changePage}
              />
            </div>
          )
        }}
      </QueryState>
    </>
  )
}
