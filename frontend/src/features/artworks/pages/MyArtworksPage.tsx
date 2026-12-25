import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePageParam } from '@/hooks/usePageParam'
import { formatVnd, imageVariant } from '@/lib/format'
import { ArtworkStatus, LABELS } from '@/types/enums'
import { useMyArtworks } from '../hooks'

const PAGE_SIZE = 20

export default function MyArtworksPage() {
  const { page, setPage, params, setFilter } = usePageParam()
  const [q, setQ] = useState('')
  const search = useDebouncedValue(q.trim(), 300)
  const status = Object.values(ArtworkStatus).find((s) => s === params.get('status'))
  const artworks = useMyArtworks({ page, limit: PAGE_SIZE, q: search || undefined, status })

  return (
    <>
      <PageHeader
        title="Tác phẩm của xưởng"
        actions={
          <Button asChild>
            <Link to="/artisan/artworks/new">Thêm tác phẩm</Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input
          type="search"
          aria-label="Tìm tác phẩm"
          placeholder="Tìm theo tên tranh…"
          className="max-w-sm"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            if (page > 1) setPage(1)
          }}
        />
        <select
          aria-label="Lọc theo trạng thái"
          value={status ?? ''}
          onChange={(e) => setFilter('status', e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Tất cả trạng thái</option>
          {Object.values(ArtworkStatus).map((s) => (
            <option key={s} value={s}>
              {LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      <QueryState
        query={artworks}
        isEmpty={(d) => d.items.length === 0}
        empty={search || status ? 'Không có tác phẩm phù hợp' : 'Xưởng chưa có tác phẩm nào'}
      >
        {(data) => (
          <>
            <ul className="divide-y rounded-lg border">
              {data.items.map((a) => (
                <li key={a.id}>
                  <Link
                    to={`/artisan/artworks/${a.id}/edit`}
                    className="flex flex-wrap items-center gap-4 p-3 hover:bg-muted/30"
                  >
                    <span className="size-14 shrink-0 overflow-hidden rounded-md bg-muted">
                      {a.coverUrl && (
                        <img src={imageVariant(a.coverUrl, 'thumb')} alt="" className="size-full object-cover" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 basis-40">
                      <span className="block truncate font-medium">{a.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        {formatVnd(a.displayPrice)} ·{' '}
                        {a.saleEnabled ? `bán lẻ, còn ${a.stockQuantity.toLocaleString('vi-VN')} bản` : 'chỉ đặt sỉ'}
                      </span>
                    </span>
                    <StatusBadge status={a.status} />
                    <span className="text-sm font-medium text-primary">Sửa</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onPageChange={setPage}
              label="tác phẩm"
              unit="tác phẩm"
            />
          </>
        )}
      </QueryState>
    </>
  )
}
