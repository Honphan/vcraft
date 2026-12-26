import { ArrowRight, Clock, Map, MapPin, Search, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pagination } from '@/components/common/Pagination'
import { EmptyState, LoadError } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePageParam } from '@/hooks/usePageParam'
import { usePageTitle } from '@/hooks/usePageTitle'
import { imageVariant } from '@/lib/format'
import { useWorkshops } from '../hooks'

const PAGE_SIZE = 12

export default function WorkshopListPage() {
  usePageTitle('Các xưởng tranh')
  const { page, setPage, params, setFilter } = usePageParam()
  const visitingOnly = params.get('visiting') === 'true'
  const [searchQuery, setSearchQuery] = useState('')
  const q = useDebouncedValue(searchQuery.trim(), 300)
  const workshopsQuery = useWorkshops({
    page,
    limit: PAGE_SIZE,
    q: q || undefined,
    visiting: visitingOnly ? 'true' : undefined,
  })
  const items = workshopsQuery.data?.items ?? []

  function handleSearch(value: string) {
    setSearchQuery(value)
    if (page > 1) setPage(1)
  }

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
              Các xưởng tranh
            </li>
          </ol>
        </nav>

        <header className="mt-5 flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-eyebrow text-primary">
              Hộ nghệ nhân xác thực · Song Hồ, Thuận Thành, Bắc Ninh
            </p>
            <h1
              id="main-content"
              tabIndex={-1}
              className="mt-2 font-serif text-[clamp(2rem,1.4rem+2vw,3.15rem)] font-semibold leading-[1.2]"
            >
              Các xưởng tranh Đông Hồ
            </h1>
            <p className="mt-3 max-w-[64ch] font-sans text-[17px] leading-[1.6] text-muted-foreground">
              Gặp gỡ những gia đình gìn giữ bộ ván khắc gỗ thị cổ, kỹ nghệ quét giấy điệp và sắc màu tự nhiên qua nhiều thế hệ.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
            <div className="w-full sm:w-72">
              <label htmlFor="workshop-search-input" className="sr-only">
                Tìm xưởng theo tên hoặc địa chỉ
              </label>
              <div className="flex h-11 items-center rounded-full border border-border bg-card px-3.5 focus-within:border-primary">
                <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  id="workshop-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Tìm tên xưởng, địa chỉ…"
                  className="min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearch('')}
                    aria-label="Xoá từ khoá tìm xưởng"
                    className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <Button asChild variant="outline" className="h-11 rounded-full px-5">
              <Link to="/map">
                <Map className="size-4" aria-hidden="true" />
                Xem bản đồ làng
              </Link>
            </Button>
          </div>
        </header>

        <div
          role="group"
          aria-label="Lọc trạng thái đón khách"
          className="mt-8 flex flex-wrap items-center gap-2.5"
        >
          <button
            type="button"
            aria-pressed={!visitingOnly}
            onClick={() => setFilter('visiting', undefined)}
            className="stamp-filter-btn px-4 text-sm font-medium"
          >
            Tất cả xưởng
          </button>
          <button
            type="button"
            aria-pressed={visitingOnly}
            onClick={() => setFilter('visiting', 'true')}
            className="stamp-filter-btn px-4 text-sm font-medium"
          >
            Đón khách tham quan
          </button>
        </div>

        <div className="mt-8">
          {workshopsQuery.isLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-80 w-full rounded-xl" />
              ))}
            </div>
          ) : workshopsQuery.isError ? (
            <LoadError error={workshopsQuery.error} onRetry={() => void workshopsQuery.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState>Không tìm thấy xưởng phù hợp với bộ lọc hiện tại.</EmptyState>
          ) : (
            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((w) => (
                <Link
                  key={w.id}
                  to={`/workshops/${w.slug}`}
                  className="woodblock-frame group flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1 hover:border-frame-border-hover"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-paper-mat">
                    {w.images?.[0] ? (
                      <img
                        src={imageVariant(w.images[0].url, 'medium')}
                        alt={w.images[0].alt ?? w.name}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                        Chưa có ảnh xưởng
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                      {w.visitingEnabled ? (
                        <Badge className="bg-cham text-diep">Đón khách tham quan</Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-card/90 text-ink-brown backdrop-blur-xs">
                          Chưa đón khách
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                      <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{w.owner?.fullName ?? 'Hộ nghệ nhân làng Đông Hồ'}</span>
                    </div>

                    <h2 className="mt-1.5 font-serif text-xl font-semibold text-foreground transition-colors group-hover:text-primary">
                      {w.name}
                    </h2>

                    {w.story && (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                        {w.story}
                      </p>
                    )}

                    <div className="mt-auto space-y-1.5 pt-4 text-xs text-muted-foreground">
                      {w.address && (
                        <p className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span>{w.address}</span>
                        </p>
                      )}
                      {w.visitingHours && (
                        <p className="flex items-start gap-1.5">
                          <Clock className="mt-0.5 size-3.5 shrink-0 text-cham" aria-hidden="true" />
                          <span>{w.visitingHours}</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-sm font-medium text-primary">
                      <span>Thăm hồ sơ xưởng</span>
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {workshopsQuery.data && (
            <Pagination
              page={workshopsQuery.data.meta.page}
              totalPages={workshopsQuery.data.meta.totalPages}
              total={workshopsQuery.data.meta.total}
              onPageChange={setPage}
              label="danh sách xưởng"
              unit="xưởng"
            />
          )}
        </div>
      </div>
    </div>
  )
}
