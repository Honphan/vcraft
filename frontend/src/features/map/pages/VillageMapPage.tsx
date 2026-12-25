import { ArrowRight, Clock, MapPin } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { SHOWCASE_WORKSHOPS } from '@/data/dongHoShowcase'
import { useWorkshopPins } from '@/features/workshops/hooks'
import type { WorkshopPin } from '@/types/api'
import { WorkshopMap } from '../components/WorkshopMap'

const SHOWCASE_PINS: WorkshopPin[] = SHOWCASE_WORKSHOPS.filter(
  (w): w is typeof w & { latitude: string; longitude: string } =>
    Boolean(w.latitude && w.longitude),
).map((w) => ({
  id: w.id,
  slug: w.slug,
  name: w.name,
  address: w.address,
  latitude: w.latitude,
  longitude: w.longitude,
  visitingEnabled: w.visitingEnabled,
  visitingHours: w.visitingHours,
  images: (w.images ?? []).map((img) => ({ url: img.url, alt: img.alt })),
}))

export default function VillageMapPage() {
  const pinsQuery = useWorkshopPins()
  const [openOnly, setOpenOnly] = useState(false)

  const pins = useMemo(() => {
    const live = pinsQuery.data
    const source = live && live.length > 0 ? live : pinsQuery.isLoading ? [] : SHOWCASE_PINS
    return openOnly ? source.filter((p) => p.visitingEnabled) : source
  }, [pinsQuery.data, pinsQuery.isLoading, openOnly])

  return (
    <div className="bg-background py-12 lg:py-16">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
        <nav aria-label="Đường dẫn trang" className="text-xs font-medium text-muted-foreground">
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="hover:text-primary">
                Trang chủ
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">
              Bản đồ xưởng
            </li>
          </ol>
        </nav>

        <header className="mt-5 flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-eyebrow text-primary">
              Song Hồ, Thuận Thành, Bắc Ninh · Bờ nam sông Đuống
            </p>
            <h1
              id="main-content"
              tabIndex={-1}
              className="mt-2 font-serif text-[clamp(2rem,1.4rem+2vw,3.15rem)] font-semibold leading-[1.2]"
            >
              Bản đồ làng tranh Đông Hồ
            </h1>
            <p className="mt-3 max-w-[64ch] font-sans text-[17px] leading-[1.6] text-muted-foreground">
              Bấm vào từng ghim để xem địa chỉ, giờ đón khách trải nghiệm in tranh và đi thẳng tới hồ sơ xưởng nghệ nhân.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5">
              <span className="size-3 rounded-full bg-son" aria-hidden="true" />
              Đang mở cửa
            </span>
            <span className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5">
              <span className="size-3 rounded-full bg-cham" aria-hidden="true" />
              Hẹn lịch trước
            </span>
          </div>
        </header>

        <div
          role="group"
          aria-label="Lọc xưởng trên bản đồ"
          className="mt-6 mb-6 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-pressed={!openOnly}
              onClick={() => setOpenOnly(false)}
              className="stamp-filter-btn px-4 text-sm font-medium"
            >
              Tất cả xưởng
            </button>
            <button
              type="button"
              aria-pressed={openOnly}
              onClick={() => setOpenOnly(true)}
              className="stamp-filter-btn px-4 text-sm font-medium"
            >
              Chỉ xưởng đang mở cửa
            </button>
          </div>

          <p className="text-sm text-muted-foreground">
            Hiển thị <strong className="text-foreground">{pins.length}</strong> điểm xưởng trên bản đồ
          </p>
        </div>

        {pinsQuery.isLoading ? (
          <Skeleton className="h-[65vh] min-h-[420px] w-full rounded-xl" />
        ) : pins.length === 0 ? (
          <EmptyState>Hiện chưa có xưởng nào khớp điều kiện lọc trên bản đồ.</EmptyState>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <WorkshopMap pins={pins} />

            <aside
              aria-label="Danh sách xưởng tranh trên bản đồ"
              className="woodblock-frame flex flex-col overflow-hidden p-4 lg:max-h-[65vh]"
            >
              <h2 className="border-b border-border pb-3 font-serif text-lg font-semibold">
                Danh sách xưởng tại làng
              </h2>
              <ul className="mt-3 space-y-3 lg:overflow-y-auto lg:pr-1">
                {pins.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/workshops/${p.slug}`}
                      className="block rounded-lg border border-border/80 bg-background/70 p-3 transition-colors hover:border-primary/60 hover:bg-card"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-serif text-base font-semibold text-foreground">{p.name}</p>
                        <Badge
                          variant={p.visitingEnabled ? 'default' : 'secondary'}
                          className={p.visitingEnabled ? 'bg-son text-diep shrink-0' : 'shrink-0'}
                        >
                          {p.visitingEnabled ? 'Mở cửa' : 'Hẹn trước'}
                        </Badge>
                      </div>
                      {p.address && (
                        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span>{p.address}</span>
                        </p>
                      )}
                      {p.visitingHours && (
                        <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                          <Clock className="mt-0.5 size-3.5 shrink-0 text-cham" aria-hidden="true" />
                          <span>{p.visitingHours}</span>
                        </p>
                      )}
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
                        Xem xưởng <ArrowRight className="size-3" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
