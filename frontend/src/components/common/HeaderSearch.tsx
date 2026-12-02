import * as React from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { SHOWCASE_ARTWORKS, getArtworkCoverUrl, ARCHIVAL_META } from '@/data/dongHoShowcase'
import { useArtworks } from '@/features/artworks/hooks'
import { formatVnd, imageVariant, normalizeVietnamese } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Artwork } from '@/types/api'

export interface HeaderSearchProps {
  variant?: 'desktop' | 'mobile'
  onSelect?: () => void
  className?: string
}

function matchesArtworkQuery(artwork: Artwork, rawQuery: string): boolean {
  const q = normalizeVietnamese(rawQuery)
  if (!q) return true
  const searchable = [
    artwork.title,
    artwork.theme ?? '',
    artwork.paperType ?? '',
    artwork.story ?? '',
    artwork.workshop?.name ?? '',
  ]
    .map(normalizeVietnamese)
    .join(' ')
  return searchable.includes(q)
}

export function HeaderSearch({
  variant = 'desktop',
  onSelect,
  className,
}: HeaderSearchProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const inputId = React.useId()
  const listId = React.useId()
  const containerRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const [query, setQuery] = React.useState('')
  const [focused, setFocused] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(-1)

  const artworksQuery = useArtworks({ limit: 24 })
  const sourceArtworks = React.useMemo(() => {
    const live = artworksQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_ARTWORKS
  }, [artworksQuery.data])

  const trimmedQuery = query.trim()
  const suggestions = React.useMemo(() => {
    if (!trimmedQuery) return []
    return sourceArtworks.filter((item) => matchesArtworkQuery(item, trimmedQuery)).slice(0, 5)
  }, [sourceArtworks, trimmedQuery])

  const showDropdown = focused && trimmedQuery.length > 0

  React.useEffect(() => {
    setFocused(false)
    setActiveIndex(-1)
  }, [location.pathname, location.search])

  React.useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  const navigateToArtworkList = (q: string) => {
    const cleaned = q.trim()
    setFocused(false)
    setActiveIndex(-1)
    onSelect?.()
    if (!cleaned) {
      navigate('/artworks')
      return
    }
    navigate(`/artworks?q=${encodeURIComponent(cleaned)}`)
  }

  const navigateToArtwork = (artwork: Artwork) => {
    setFocused(false)
    setActiveIndex(-1)
    setQuery('')
    onSelect?.()
    navigate(`/artworks/${artwork.slug}`)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      navigateToArtwork(suggestions[activeIndex])
      return
    }
    navigateToArtworkList(query)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setFocused(false)
      setActiveIndex(-1)
      return
    }

    if (e.key === 'ArrowDown') {
      if (!showDropdown || suggestions.length === 0) return
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % suggestions.length)
      return
    }

    if (e.key === 'ArrowUp') {
      if (!showDropdown || suggestions.length === 0) return
      e.preventDefault()
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1))
      return
    }

    if (e.key === 'Enter') {
      // IME safety: bỏ qua Enter khi người dùng đang gõ dấu tiếng Việt hoặc chọn bộ gõ
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return
      }
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault()
        navigateToArtwork(suggestions[activeIndex])
      }
    }
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <form
        role="search"
        onSubmit={handleSubmit}
        className={cn(
          'flex items-center rounded-full border border-border bg-card/95 transition-colors focus-within:border-primary focus-within:bg-card',
          variant === 'mobile' ? 'h-11 px-3.5 shadow-sm' : 'h-10 px-3',
        )}
      >
        <label htmlFor={inputId} className="sr-only">
          Tìm kiếm sản phẩm tranh Đông Hồ
        </label>
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          ref={inputRef}
          id={inputId}
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setActiveIndex(-1)
            setFocused(true)
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            variant === 'mobile'
              ? 'Tìm tranh Đông Hồ (ví dụ: Đám cưới chuột)…'
              : 'Tìm tranh Đông Hồ…'
          }
          aria-controls={showDropdown ? listId : undefined}
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          className="min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setActiveIndex(-1)
              inputRef.current?.focus()
            }}
            aria-label="Xóa từ khóa tìm kiếm"
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="submit"
          aria-label="Tìm kiếm"
          className={cn(
            'ml-1 flex shrink-0 items-center justify-center rounded-full bg-[#8A251A] text-[#FAF6EE] transition-colors hover:bg-[#6E1B12] cursor-pointer',
            variant === 'mobile' ? 'h-7 px-3 text-xs font-medium' : 'size-7',
          )}
        >
          {variant === 'mobile' ? 'Tìm' : <ArrowRight className="size-3.5" aria-hidden="true" />}
        </button>
      </form>

      {showDropdown && (
        <div
          id={listId}
          role="region"
          aria-label="Gợi ý tranh phù hợp"
          className={cn(
            'absolute top-full z-[65] mt-2 overflow-hidden rounded-xl border border-[#DECDB3] bg-card shadow-[0_20px_45px_rgba(27,23,22,0.18)]',
            variant === 'desktop'
              ? 'right-0 left-auto w-full min-w-[22rem] max-w-[92vw]'
              : 'inset-x-0',
          )}
        >
          {suggestions.length === 0 ? (
            <div className="px-4 py-5 text-center">
              <p className="text-xs text-muted-foreground">
                Chưa thấy tranh khớp với “<strong>{trimmedQuery}</strong>”.
              </p>
              <button
                type="button"
                onClick={() => navigateToArtworkList(query)}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Tìm trong toàn bộ Bộ sưu tập
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-border/70">
                {suggestions.map((item, idx) => {
                  const isActive = idx === activeIndex
                  const coverSrc =
                    imageVariant(item.coverUrl, 'thumb') ?? getArtworkCoverUrl(item)
                  const dimensions = ARCHIVAL_META[item.slug]?.dimensions ?? '37 × 26 cm'
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => navigateToArtwork(item)}
                        className={cn(
                          'flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                          isActive ? 'bg-muted' : 'hover:bg-muted/70',
                        )}
                      >
                        <img
                          src={coverSrc}
                          alt={item.title}
                          width={48}
                          height={36}
                          className="h-10 w-12 shrink-0 rounded border border-[#DECDB3] bg-[#F2E9D8] object-contain p-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-[family-name:var(--font-artwork)] text-sm font-bold text-[#3B1E11]">
                            {item.title}
                          </p>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            {dimensions}
                          </p>
                        </div>
                        <span className="shrink-0 font-serif text-xs font-bold text-[#8A251A] tabular-nums">
                          {formatVnd(item.displayPrice)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              <button
                type="button"
                onClick={() => navigateToArtworkList(query)}
                className="flex w-full items-center justify-between border-t border-border bg-muted/60 px-3.5 py-2.5 text-xs font-semibold text-primary transition-colors hover:bg-muted cursor-pointer"
              >
                <span className="truncate">
                  Xem tất cả kết quả cho “{trimmedQuery}”
                </span>
                <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
