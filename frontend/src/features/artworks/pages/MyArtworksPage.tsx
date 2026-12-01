import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatVnd, imageVariant } from '@/lib/format'
import { useMyArtworks } from '../hooks'

export default function MyArtworksPage() {
  const artworks = useMyArtworks()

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
      <QueryState query={artworks} isEmpty={(d) => d.length === 0} empty="Xưởng chưa có tác phẩm nào">
        {(items) => (
          <ul className="divide-y rounded-lg border">
            {items.map((a) => (
              <li key={a.id} className="flex items-center gap-4 p-3">
                <div className="size-14 shrink-0 overflow-hidden rounded-md bg-muted">
                  {a.coverUrl && (
                    <img src={imageVariant(a.coverUrl, 'thumb')} alt="" className="size-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.title}</p>
                  <p className="text-sm text-muted-foreground">{formatVnd(a.displayPrice)}</p>
                </div>
                <StatusBadge status={a.status} />
                {/* TODO: trang sửa tác phẩm + upload ảnh (useUploadArtworkImages) */}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </>
  )
}
