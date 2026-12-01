import { Link } from 'react-router-dom'
import { QueryState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { ArtworkCard } from '@/features/artworks/components/ArtworkCard'
import { useArtworks } from '@/features/artworks/hooks'

export default function HomePage() {
  const artworks = useArtworks({ limit: 8 })

  return (
    <>
      <section className="border-b bg-gradient-to-b from-hoe/20 to-transparent">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <p className="text-sm uppercase tracking-[0.3em] text-primary">Triển lãm số</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
            Tranh dân gian Đông Hồ, từ ván khắc đến tay bạn
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            Mỗi bức tranh có nhật ký riêng: từ ngày quét điệp, chế màu đến lần in cuối. Quét mã QR để
            đọc câu chuyện của lô tranh bạn cầm trên tay.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/artworks">Xem triển lãm</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/map">Bản đồ xưởng mở cửa</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-semibold">Tác phẩm mới</h2>
          <Link to="/artworks" className="text-sm text-primary hover:underline">
            Xem tất cả
          </Link>
        </div>
        <QueryState query={artworks} isEmpty={(d) => d.items.length === 0} empty="Chưa có tác phẩm nào">
          {(data) => (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              {data.items.map((a) => (
                <ArtworkCard key={a.id} artwork={a} />
              ))}
            </div>
          )}
        </QueryState>
      </section>
    </>
  )
}
