import type { UseQueryResult } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { QueryState } from '@/components/common/QueryState'
import { imageVariant } from '@/lib/format'
import type { Paginated, Workshop } from '@/types/api'
import { siteImage } from '@/lib/siteImage'

export function WorkshopsSection({ query }: { query: UseQueryResult<Paginated<Workshop>> }) {
  return (
    <div>
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p className="editorial-eyebrow text-primary">Xưởng nghệ nhân Song Hồ, Bắc Ninh</p>
          <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.22] sm:text-4xl lg:text-[2.75rem]">
            Một chuyến về Kinh Bắc
          </h2>
        </div>
        <Link
          to="/map"
          className="antique-btn antique-btn-outline inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[3px] px-5 py-2.5 text-sm font-medium"
        >
          <MapPin className="size-4 text-primary" aria-hidden="true" />
          Mở bản đồ làng nghề
        </Link>
      </div>

      <div className="mt-10">
        <QueryState query={query} isEmpty={(d) => d.items.length === 0} empty="Chưa có xưởng nào được duyệt">
          {(data) => (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {data.items.map((ws) => {
                const thumbSrc =
                  imageVariant(ws.images?.[0]?.url, 'medium') ?? siteImage('craft/workshop-courtyard.webp')
                return (
                  <article
                    key={ws.id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-frame-border bg-card shadow-[0_10px_24px_-12px_rgba(68,38,23,0.12)] transition-all hover:-translate-y-1 hover:shadow-lg"
                  >
                    <Link to={`/workshops/${ws.slug}`} className="flex flex-1 flex-col">
                      <div className="overflow-hidden bg-muted">
                        <img
                          src={thumbSrc}
                          alt={ws.name}
                          width={480}
                          height={320}
                          loading="lazy"
                          className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        <span className="text-[11px] font-semibold text-primary">
                          {ws.visitingEnabled ? 'Đón khách tham quan' : 'Chưa đón khách tham quan'}
                        </span>
                        <h3 className="mt-1.5 font-serif text-lg font-bold leading-snug text-foreground group-hover:text-primary">
                          {ws.name}
                        </h3>
                        <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-muted-foreground">
                          {ws.story}
                        </p>
                        <p className="mt-4 border-t border-border pt-3 text-[11px] font-medium text-foreground/80">
                          {ws.visitingHours ?? 'Song Hồ, Bắc Ninh'}
                        </p>
                      </div>
                    </Link>
                  </article>
                )
              })}
            </div>
          )}
        </QueryState>
      </div>
    </div>
  )
}
