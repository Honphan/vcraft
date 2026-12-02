import * as React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { SHOWCASE_ARTWORKS } from '@/data/dongHoShowcase'
import { ArtworkCard } from '@/features/artworks/components/ArtworkCard'
import { useArtworks } from '@/features/artworks/hooks'
import { normalizeVietnamese } from '@/lib/format'
import { Button } from '@/components/ui/button'

const THEME_FILTERS = [
  'Tất cả',
  'Chúc tụng',
  'Sinh hoạt dân gian',
  'Châm biếm & Phê phán',
  'Lịch sử & Anh hùng',
  'Thờ cúng & Nghi lễ',
] as const

const PAGE_SIZE = 9

export default function ArtworkListPage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const q = params.get('q') ?? ''
  const selectedTheme = params.get('theme') ?? 'Tất cả'

  const artworksQuery = useArtworks({ page, q: q || undefined, limit: PAGE_SIZE })

  const updateParams = (next: Record<string, string | undefined>) => {
    const merged = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => (v ? merged.set(k, v) : merged.delete(k)))
    setParams(merged)
  }

  const resetFilters = () => {
    setParams({})
  }

  const liveData = artworksQuery.data
  const useLiveApi = Boolean(liveData && liveData.items.length > 0 && selectedTheme === 'Tất cả')

  const fallbackFiltered = React.useMemo(() => {
    const normalizedQ = normalizeVietnamese(q)
    return SHOWCASE_ARTWORKS.filter((item) => {
      if (selectedTheme !== 'Tất cả' && item.theme !== selectedTheme) {
        return false
      }
      if (!normalizedQ) return true
      const searchable = [
        item.title,
        item.theme ?? '',
        item.paperType ?? '',
        item.story ?? '',
        item.workshop?.name ?? '',
      ]
        .map(normalizeVietnamese)
        .join(' ')
      return searchable.includes(normalizedQ)
    })
  }, [q, selectedTheme])

  const items = useLiveApi && liveData
    ? liveData.items
    : fallbackFiltered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const totalCount = useLiveApi && liveData ? liveData.meta.total : fallbackFiltered.length
  const totalPages = useLiveApi && liveData
    ? liveData.meta.totalPages
    : Math.max(1, Math.ceil(fallbackFiltered.length / PAGE_SIZE))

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
              Bộ sưu tập
            </li>
          </ol>
        </nav>

        <header className="mt-5 flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-eyebrow text-primary">Phòng trưng bày số · Đông Hồ</p>
            <h1
              id="main-content"
              tabIndex={-1}
              className="mt-2 font-serif text-[clamp(2rem,1.4rem+2vw,3.15rem)] font-semibold leading-[1.2]"
            >
              Bộ sưu tập tranh dân gian Đông Hồ
            </h1>
            <p className="mt-3 max-w-[64ch] font-sans text-[17px] leading-[1.6] text-muted-foreground">
              Tìm kiếm và lọc các dòng tranh chúc tụng, sinh hoạt, châm biếm và lịch sử được in tay từ mộc bản gỗ thị trên giấy điệp truyền thống.
            </p>
          </div>

          <form
            role="search"
            className="w-full lg:w-80"
            onSubmit={(e) => {
              e.preventDefault()
              const formVal = String(new FormData(e.currentTarget).get('q') ?? '').trim()
              updateParams({ q: formVal || undefined, page: undefined })
            }}
          >
            <label htmlFor="gallery-search-input" className="sr-only">
              Tìm tranh theo tên, tích truyện hoặc xưởng
            </label>
            <div className="flex h-11 items-center rounded-full border border-border bg-card px-3.5 focus-within:border-primary">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                id="gallery-search-input"
                name="q"
                type="search"
                key={q}
                defaultValue={q}
                placeholder="Tìm Đám cưới chuột, Lợn đàn…"
                className="min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => updateParams({ q: undefined, page: undefined })}
                  aria-label="Xóa từ khóa"
                  className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                className="ml-1 rounded-full bg-[#8A251A] px-3 py-1 text-xs font-medium text-[#FAF6EE] hover:bg-[#6E1B12] cursor-pointer"
              >
                Tìm
              </button>
            </div>
          </form>
        </header>

        {/* Theme filter stamps */}
        <div
          role="group"
          aria-label="Lọc theo chủ đề tranh"
          className="mt-8 flex flex-wrap items-center gap-2.5"
        >
          {THEME_FILTERS.map((theme) => {
            const active = selectedTheme === theme
            return (
              <button
                key={theme}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  updateParams({
                    theme: theme === 'Tất cả' ? undefined : theme,
                    page: undefined,
                  })
                }
                className={`min-h-10 rounded-[2px] border px-4 py-2 text-sm font-medium transition-all cursor-pointer active:translate-y-[2px] ${
                  active
                    ? 'border-[#571410] bg-[#8E241E] text-primary-foreground shadow-[inset_0_0_0_2px_rgba(250,246,238,0.22),0_2px_0_#440F0B]'
                    : 'border-[#B89F7A] bg-[#F7EFE0] text-[#5C1C14] shadow-[0_2px_0_#C5AE88] hover:border-[#8E241E] hover:text-[#8E241E]'
                }`}
              >
                {theme === 'Tất cả' ? `Tất cả (${SHOWCASE_ARTWORKS.length})` : theme}
              </button>
            )
          })}
        </div>

        {(q || selectedTheme !== 'Tất cả') && (
          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            {q && (
              <button
                type="button"
                onClick={() => updateParams({ q: undefined, page: undefined })}
                className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-[#FBF1EE] px-3.5 py-1.5 font-medium text-primary hover:bg-primary/10 cursor-pointer"
              >
                Từ khóa: “{q}”
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
            {selectedTheme !== 'Tất cả' && (
              <button
                type="button"
                onClick={() => updateParams({ theme: undefined, page: undefined })}
                className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-[#FBF1EE] px-3.5 py-1.5 font-medium text-primary hover:bg-primary/10 cursor-pointer"
              >
                Chủ đề: {selectedTheme}
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="px-2 font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          </div>
        )}

        {items.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <h2 className="font-serif text-xl font-semibold">Chưa tìm thấy tác phẩm phù hợp</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Hãy thử bỏ bớt bộ lọc chủ đề hoặc tìm với từ khóa ngắn hơn như “Đám cưới chuột”, “Lợn”, “Gà”.
            </p>
            <Button onClick={resetFilters} variant="outline" className="mt-5">
              Xem toàn bộ bộ sưu tập
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
              {items.map((artwork, index) => (
                <ArtworkCard key={artwork.id} artwork={artwork} priority={page === 1 && index === 0} />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Phân trang bộ sưu tập"
                className="mt-12 flex items-center justify-between border-t border-border pt-7"
              >
                <p className="text-xs font-medium text-muted-foreground tabular-nums">
                  Trang <strong>{page}</strong> / {totalPages} · {totalCount} tác phẩm
                </p>
                <div className="flex items-center gap-2.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => updateParams({ page: String(page - 1) })}
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                    Trang trước
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => updateParams({ page: String(page + 1) })}
                  >
                    Trang sau
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  )
}
