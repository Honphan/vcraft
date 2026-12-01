import { Link, useParams } from 'react-router-dom'
import { ImageGallery } from '@/components/common/ImageGallery'
import { QueryState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { formatVnd } from '@/lib/format'
import { useArtwork } from '../hooks'

export default function ArtworkDetailPage() {
  const { slug = '' } = useParams()
  const artwork = useArtwork(slug)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <QueryState query={artwork}>
        {(a) => (
          <div className="grid gap-10 md:grid-cols-2">
            <ImageGallery images={a.images ?? []} title={a.title} />
            <div>
              <Link to={`/workshops/${a.workshop?.slug}`} className="text-sm text-primary hover:underline">
                {a.workshop?.name}
              </Link>
              <h1 className="mt-1 text-3xl font-bold md:text-4xl">{a.title}</h1>
              <p className="mt-3 text-xl">{formatVnd(a.displayPrice)}</p>
              <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Chủ đề</dt>
                <dd>{a.theme ?? '—'}</dd>
                <dt className="text-muted-foreground">Giấy</dt>
                <dd>{a.paperType ?? '—'}</dd>
                <dt className="text-muted-foreground">Kỹ thuật</dt>
                <dd>{a.technique ?? '—'}</dd>
              </dl>
              {a.story && <p className="mt-6 leading-relaxed whitespace-pre-line">{a.story}</p>}

              {a.batches && a.batches.length > 0 && (
                <div className="mt-8">
                  <h2 className="mb-2 text-lg font-semibold">Truy xuất theo lô</h2>
                  <div className="flex flex-wrap gap-2">
                    {a.batches.map((b) => (
                      <Button key={b.batchCode} asChild variant="outline" size="sm">
                        <Link to={`/trace/${b.batchCode}`}>{b.batchCode}</Link>
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <Button asChild className="mt-8" size="lg">
                <Link to={`/buyer/rfqs/new?artworkId=${a.id}`}>Yêu cầu báo giá mua sỉ</Link>
              </Button>
            </div>
          </div>
        )}
      </QueryState>
    </div>
  )
}
