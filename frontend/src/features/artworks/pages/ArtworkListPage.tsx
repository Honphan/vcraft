import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ArtworkCard } from '../components/ArtworkCard'
import { useArtworks } from '../hooks'

export default function ArtworkListPage() {
  // Lưu bộ lọc trên URL để chia sẻ link và quay lại đúng trang
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') ?? 1)
  const q = params.get('q') ?? ''
  const artworks = useArtworks({ page, q: q || undefined, limit: 12 })

  function update(next: Record<string, string | undefined>) {
    const merged = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => (v ? merged.set(k, v) : merged.delete(k)))
    setParams(merged)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Triển lãm tranh" description="Các mẫu tranh đang được các xưởng trưng bày" />
      <form
        className="mb-8 flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          update({ q: String(new FormData(e.currentTarget).get('q') ?? '') || undefined, page: undefined })
        }}
      >
        <Input name="q" defaultValue={q} placeholder="Tìm theo tên tranh…" aria-label="Tìm tranh" />
        <Button type="submit">Tìm</Button>
      </form>

      <QueryState query={artworks} isEmpty={(d) => d.items.length === 0} empty="Không có tác phẩm phù hợp">
        {(data) => (
          <>
            <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
              {data.items.map((a) => (
                <ArtworkCard key={a.id} artwork={a} />
              ))}
            </div>
            {data.meta.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <Button variant="outline" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                  Trước
                </Button>
                <span className="text-sm text-muted-foreground">
                  Trang {data.meta.page}/{data.meta.totalPages}
                </span>
                <Button
                  variant="outline"
                  disabled={page >= data.meta.totalPages}
                  onClick={() => update({ page: String(page + 1) })}
                >
                  Sau
                </Button>
              </div>
            )}
          </>
        )}
      </QueryState>
    </div>
  )
}
