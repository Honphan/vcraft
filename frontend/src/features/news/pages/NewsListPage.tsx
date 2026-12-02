import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, Clock, Search, X } from 'lucide-react'
import { NEWS_EXTRA_BY_SLUG, SHOWCASE_NEWS } from '@/data/dongHoShowcase'
import { useNewsList } from '@/features/news/hooks'
import { formatDate, normalizeVietnamese } from '@/lib/format'
import { Button } from '@/components/ui/button'

const NEWS_CATEGORIES = [
  'Tất cả',
  'Sự kiện làng nghề',
  'Chuyển đổi số di sản',
  'Bảo tồn di sản',
  'Kỹ nghệ & Chất liệu',
] as const

export default function NewsListPage() {
  const newsQuery = useNewsList({ limit: 20 })
  const [selectedCategory, setSelectedCategory] = React.useState<string>('Tất cả')
  const [searchQuery, setSearchQuery] = React.useState('')

  const posts = React.useMemo(() => {
    const live = newsQuery.data?.items
    return live && live.length > 0 ? live : SHOWCASE_NEWS
  }, [newsQuery.data])

  const filteredPosts = React.useMemo(() => {
    const normalizedQ = normalizeVietnamese(searchQuery)
    return posts.filter((post) => {
      const extra = NEWS_EXTRA_BY_SLUG[post.slug]
      const category = extra?.category ?? 'Tin làng nghề'
      if (selectedCategory !== 'Tất cả' && category !== selectedCategory) {
        return false
      }
      if (!normalizedQ) return true
      const haystack = [
        post.title,
        post.body,
        category,
        post.author?.fullName ?? '',
        ...(extra?.tags ?? []),
      ]
        .map(normalizeVietnamese)
        .join(' ')
      return haystack.includes(normalizedQ)
    })
  }, [posts, selectedCategory, searchQuery])

  const showLead =
    selectedCategory === 'Tất cả' && !searchQuery.trim() && filteredPosts.length > 0
  const leadPost = showLead ? filteredPosts[0] : null
  const gridPosts = showLead ? filteredPosts.slice(1) : filteredPosts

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
              Tin tức
            </li>
          </ol>
        </nav>

        <header className="mt-5 flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-eyebrow text-primary">
              Bản tin Ban Quản lý Làng nghề Đông Hồ
            </p>
            <h1
              id="main-content"
              tabIndex={-1}
              className="mt-2 font-serif text-[clamp(2rem,1.4rem+2vw,3.15rem)] font-semibold leading-[1.2]"
            >
              Tin tức &amp; sự kiện làng tranh
            </h1>
            <p className="mt-3 max-w-[64ch] font-sans text-[17px] leading-[1.6] text-muted-foreground">
              Ghi chép hoạt động truyền nghề, triển lãm theo mùa, kỹ nghệ giấy dó quét điệp và hành trình số hóa nhật ký lô in tại Song Hồ.
            </p>
          </div>

          <div className="w-full lg:w-80">
            <label htmlFor="news-search-input" className="sr-only">
              Tìm bài viết theo tiêu đề hoặc từ khóa
            </label>
            <div className="flex h-11 items-center rounded-full border border-border bg-card px-3.5 focus-within:border-primary">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                id="news-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tin triển lãm, giấy điệp, QR…"
                className="min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa lọc tin"
                  className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Category Filter Stamps */}
        <div
          role="group"
          aria-label="Lọc tin tức theo chuyên mục"
          className="mt-8 flex flex-wrap items-center gap-2.5"
        >
          {NEWS_CATEGORIES.map((category) => {
            const active = selectedCategory === category
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category)}
                className={`min-h-10 rounded-[2px] border px-4 py-2 text-sm font-medium transition-all cursor-pointer active:translate-y-[2px] ${
                  active
                    ? 'border-[#571410] bg-[#8E241E] text-primary-foreground shadow-[inset_0_0_0_2px_rgba(250,246,238,0.22),0_2px_0_#440F0B]'
                    : 'border-[#B89F7A] bg-[#F7EFE0] text-[#5C1C14] shadow-[0_2px_0_#C5AE88] hover:border-[#8E241E] hover:text-[#8E241E]'
                }`}
              >
                {category}
              </button>
            )
          })}
        </div>

        {filteredPosts.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <h2 className="font-serif text-xl font-semibold">Chưa tìm thấy bài viết phù hợp</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Thử chuyển về chuyên mục Tất cả hoặc tìm với từ khóa ngắn hơn.
            </p>
            <Button
              variant="outline"
              className="mt-5"
              onClick={() => {
                setSelectedCategory('Tất cả')
                setSearchQuery('')
              }}
            >
              Xem toàn bộ tin tức
            </Button>
          </div>
        ) : (
          <div className="mt-10 space-y-10">
            {leadPost && (
              <article className="group overflow-hidden rounded-2xl border border-[#DECDB3] bg-card shadow-[0_14px_34px_-12px_rgba(68,38,23,0.14)] transition-shadow hover:shadow-[0_20px_44px_-14px_rgba(68,38,23,0.22)]">
                <Link to={`/news/${leadPost.slug}`} className="grid items-stretch lg:grid-cols-12">
                  <div className="overflow-hidden bg-muted lg:col-span-6">
                    <img
                      src={NEWS_EXTRA_BY_SLUG[leadPost.slug]?.coverUrl ?? '/images/craft/workshop-courtyard.jpg'}
                      alt={leadPost.title}
                      width={800}
                      height={500}
                      className="aspect-[16/10] h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground">
                        <span className="rounded-full border border-[#8A251A]/30 bg-[#FBF1EE] px-3 py-0.5 font-semibold text-[#8A251A]">
                          {NEWS_EXTRA_BY_SLUG[leadPost.slug]?.category ?? 'Tin làng nghề'}
                        </span>
                        <time
                          dateTime={leadPost.publishedAt ?? leadPost.createdAt}
                          className="inline-flex items-center gap-1 tabular-nums"
                        >
                          <Calendar className="size-3.5" aria-hidden="true" />
                          {formatDate(leadPost.publishedAt ?? leadPost.createdAt)}
                        </time>
                        {NEWS_EXTRA_BY_SLUG[leadPost.slug]?.readTimeMinutes && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5" aria-hidden="true" />
                            {NEWS_EXTRA_BY_SLUG[leadPost.slug].readTimeMinutes} phút đọc
                          </span>
                        )}
                      </div>
                      <h2 className="mt-4 font-serif text-2xl font-bold leading-snug text-[#3B1E11] transition-colors group-hover:text-[#8A251A] sm:text-3xl">
                        {leadPost.title}
                      </h2>
                      <p className="mt-3 line-clamp-3 font-sans text-base leading-[1.65] text-muted-foreground">
                        {NEWS_EXTRA_BY_SLUG[leadPost.slug]?.excerpt ?? leadPost.body}
                      </p>
                    </div>
                    <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs">
                      <span className="font-medium text-muted-foreground">
                        {leadPost.author?.fullName ?? 'Ban Quản lý Làng nghề Đông Hồ'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#8A251A]">
                        Đọc bài viết
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              </article>
            )}

            {gridPosts.length > 0 && (
              <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                {gridPosts.map((post) => {
                  const extra = NEWS_EXTRA_BY_SLUG[post.slug]
                  return (
                    <article
                      key={post.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-[#DECDB3] bg-card shadow-[0_10px_24px_-12px_rgba(68,38,23,0.12)] transition-all hover:-translate-y-1 hover:shadow-[0_18px_36px_-14px_rgba(68,38,23,0.2)]"
                    >
                      <Link to={`/news/${post.slug}`} className="flex flex-1 flex-col">
                        <div className="overflow-hidden bg-muted">
                          <img
                            src={extra?.coverUrl ?? '/images/craft/step-diep-paper.jpg'}
                            alt={post.title}
                            width={640}
                            height={400}
                            loading="lazy"
                            className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                        <div className="flex flex-1 flex-col p-6">
                          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-muted-foreground">
                            <span className="font-semibold text-[#8A251A]">
                              {extra?.category ?? 'Tin làng nghề'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <time
                              dateTime={post.publishedAt ?? post.createdAt}
                              className="inline-flex items-center gap-1 tabular-nums"
                            >
                              <Calendar className="size-3" aria-hidden="true" />
                              {formatDate(post.publishedAt ?? post.createdAt)}
                            </time>
                          </div>
                          <h2 className="mt-2.5 font-serif text-xl font-bold leading-snug text-[#3B1E11] transition-colors group-hover:text-[#8A251A]">
                            {post.title}
                          </h2>
                          <p className="mt-2.5 line-clamp-3 flex-1 font-sans text-sm leading-[1.65] text-muted-foreground">
                            {extra?.excerpt ?? post.body}
                          </p>
                          <div className="mt-5 flex items-center justify-between border-t border-border pt-3.5 text-xs">
                            <span className="truncate text-muted-foreground">
                              {post.author?.fullName ?? 'Ban Quản lý Làng nghề Đông Hồ'}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#8A251A]">
                              Chi tiết
                              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
