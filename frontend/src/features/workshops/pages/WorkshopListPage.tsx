import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { imageVariant } from '@/lib/format'
import { useWorkshops } from '../hooks'

export default function WorkshopListPage() {
  const [visitingOnly, setVisitingOnly] = useState(false)
  const workshops = useWorkshops({ limit: 24, visiting: visitingOnly ? 'true' : undefined })

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Các xưởng tranh" description="Những hộ gia đình đang giữ nghề in tranh Đông Hồ" />
      <label className="mb-6 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={visitingOnly}
          onChange={(e) => setVisitingOnly(e.target.checked)}
          className="accent-primary"
        />
        Chỉ hiện xưởng đang mở cửa đón khách
      </label>
      <QueryState query={workshops} isEmpty={(d) => d.items.length === 0} empty="Chưa có xưởng nào">
        {(data) => (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((w) => (
              <Link key={w.id} to={`/workshops/${w.slug}`} className="group overflow-hidden rounded-lg border bg-card">
                <div className="aspect-video bg-muted">
                  {w.images?.[0] && (
                    <img
                      src={imageVariant(w.images[0].url, 'medium')}
                      alt={w.name}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-heading text-lg group-hover:text-primary">{w.name}</h2>
                    {w.visitingEnabled && <Badge variant="secondary">Mở cửa</Badge>}
                  </div>
                  {w.address && (
                    <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="size-3.5" /> {w.address}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </QueryState>
    </div>
  )
}
