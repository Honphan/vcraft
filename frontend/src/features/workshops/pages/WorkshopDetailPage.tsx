import { Clock, MapPin } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { ImageGallery } from '@/components/common/ImageGallery'
import { QueryState } from '@/components/common/QueryState'
import { ArtworkCard } from '@/features/artworks/components/ArtworkCard'
import { useWorkshop } from '../hooks'

export default function WorkshopDetailPage() {
  const { slug = '' } = useParams()
  const workshop = useWorkshop(slug)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <QueryState query={workshop}>
        {(w) => (
          <>
            <div className="grid gap-10 md:grid-cols-2">
              <ImageGallery images={w.images ?? []} title={w.name} />
              <div>
                <p className="text-sm text-muted-foreground">Nghệ nhân {w.owner?.fullName}</p>
                <h1 className="mt-1 text-3xl font-bold md:text-4xl">{w.name}</h1>
                {w.address && (
                  <p className="mt-3 flex items-center gap-2 text-muted-foreground">
                    <MapPin className="size-4" /> {w.address}
                  </p>
                )}
                {w.visitingEnabled && (
                  <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                    <Clock className="size-4" /> Đón khách: {w.visitingHours ?? 'liên hệ trước'}
                  </p>
                )}
                {w.story && <p className="mt-6 leading-relaxed whitespace-pre-line">{w.story}</p>}
                {/* TODO: chứng nhận chất lượng của xưởng */}
              </div>
            </div>

            <h2 className="mt-14 mb-6 text-2xl font-semibold">Tác phẩm của xưởng</h2>
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
              {w.artworks?.map((a) => (
                <ArtworkCard key={a.id} artwork={{ ...a, workshop: { id: w.id, slug: w.slug, name: w.name } }} />
              ))}
            </div>
          </>
        )}
      </QueryState>
    </div>
  )
}
