import type { UseQueryResult } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatDate } from '@/lib/format'
import type { Paginated, Rfq } from '@/types/api'

interface RfqListProps {
  query: UseQueryResult<Paginated<Rfq>>
  /** Trang chi tiết nằm ở `${basePath}/:id` */
  basePath: string
  empty: string
  onPageChange: (page: number) => void
}

export function RfqList({ query, basePath, empty, onPageChange }: RfqListProps) {
  return (
    <QueryState query={query} isEmpty={(d) => d.items.length === 0} empty={empty}>
      {(data) => (
        <>
          <ul className="divide-y rounded-lg border">
            {data.items.map((r) => (
              <li key={r.id}>
                <Link to={`${basePath}/${r.id}`} className="flex flex-wrap items-center gap-4 p-4 hover:bg-muted/30">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-medium break-words">{r.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {r.buyer && `${r.buyer.fullName} · `}
                      {r.quantity.toLocaleString('vi-VN')} bản
                      {r.requiredDate && ` · cần trước ${formatDate(r.requiredDate)}`} · {r._count?.bids ?? 0} báo giá
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
          <Pagination
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            onPageChange={onPageChange}
            label="yêu cầu báo giá"
            unit="yêu cầu"
          />
        </>
      )}
    </QueryState>
  )
}
