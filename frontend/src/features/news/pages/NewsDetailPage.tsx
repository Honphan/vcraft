import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Calendar, Check, Clock, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { NEWS_EXTRA_BY_SLUG, SHOWCASE_NEWS } from '@/data/dongHoShowcase'
import { useNewsPost } from '@/features/news/hooks'
import { formatDate } from '@/lib/format'
import { siteImage } from '@/lib/siteImage'

export default function NewsDetailPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const postQuery = useNewsPost(slug)
  const [copied, setCopied] = React.useState(false)

  const fallbackPost = React.useMemo(
    () => SHOWCASE_NEWS.find((item) => item.slug === slug || item.id === slug),
    [slug],
  )
  const post = postQuery.data ?? fallbackPost

  const related = React.useMemo(() => {
    if (!post) return []
    return SHOWCASE_NEWS.filter((item) => item.slug !== post.slug).slice(0, 3)
  }, [post])

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      toast.success('Đã sao chép liên kết bài viết')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.info('Không thể sao chép tự động, bạn có thể sao chép trên thanh địa chỉ.')
    }
  }

  if (postQuery.isPending && !post) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-5 py-14 sm:px-8">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-14 w-4/5 animate-pulse rounded bg-muted" />
        <div className="aspect-[16/9] w-full animate-pulse rounded-2xl bg-muted" />
      </div>
    )
  }

  if (!post) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 text-center">
        <h1 id="main-content" tabIndex={-1} className="font-serif text-2xl font-semibold">
          Không tìm thấy bài viết
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Bài viết có thể đã được chuyển hoặc đường dẫn chưa chính xác.
        </p>
        <Button className="mt-6" onClick={() => navigate('/news')}>
          Quay lại trang Tin tức
        </Button>
      </div>
    )
  }

  const extra = NEWS_EXTRA_BY_SLUG[post.slug]
  const paragraphs = post.body.split(/\n{2,}/).filter(Boolean)

  return (
    <div className="bg-background py-10 lg:py-14">
      <div className="mx-auto max-w-4xl px-5 sm:px-8">
        <nav aria-label="Đường dẫn bài viết" className="text-xs font-medium text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link to="/" className="hover:text-primary">
                Trang chủ
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link to="/news" className="hover:text-primary">
                Tin tức
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="max-w-[65vw] truncate text-foreground sm:max-w-md">
              {post.title}
            </li>
          </ol>
        </nav>

        <article className="mt-7">
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground">
              <span className="rounded-full border border-primary/30 bg-primary-soft px-3 py-0.5 font-semibold text-primary">
                {extra?.category ?? 'Tin làng nghề'}
              </span>
              <time
                dateTime={post.publishedAt ?? post.createdAt}
                className="inline-flex items-center gap-1 tabular-nums"
              >
                <Calendar className="size-3.5" aria-hidden="true" />
                {formatDate(post.publishedAt ?? post.createdAt)}
              </time>
              {extra?.readTimeMinutes && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {extra.readTimeMinutes} phút đọc
                </span>
              )}
            </div>

            <h1
              id="main-content"
              tabIndex={-1}
              className="font-serif text-[clamp(1.85rem,1.35rem+1.8vw,2.75rem)] font-bold leading-[1.22] text-ink-warm"
            >
              {post.title}
            </h1>

            <div className="flex flex-wrap items-center justify-between gap-4 border-y border-border py-3.5 text-xs">
              <span className="font-medium text-foreground/85">
                Thực hiện: <strong>{post.author?.fullName ?? 'Ban Quản lý Làng nghề Đông Hồ'}</strong>
              </span>
              <Button type="button" variant="outline" size="sm" onClick={handleCopyShareLink}>
                {copied ? (
                  <>
                    <Check className="size-3.5 text-cham" aria-hidden="true" />
                    Đã sao chép
                  </>
                ) : (
                  <>
                    <Share2 className="size-3.5" aria-hidden="true" />
                    Chia sẻ bài viết
                  </>
                )}
              </Button>
            </div>
          </header>

          {extra?.coverUrl && (
            <figure className="mt-8 overflow-hidden rounded-2xl border border-frame-border bg-paper-mat p-2.5 shadow-sm">
              <img
                src={extra.coverUrl}
                alt={post.title}
                width={960}
                height={540}
                fetchPriority="high"
                className="aspect-[16/9] w-full rounded-xl object-cover"
              />
            </figure>
          )}

          <div className="mt-8 space-y-5 font-sans text-[17px] leading-[1.75] text-foreground/85">
            {extra?.excerpt && (
              <p className="font-serif text-xl font-medium leading-relaxed text-ink-warm">
                {extra.excerpt}
              </p>
            )}
            {paragraphs.map((paragraph, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>

          {extra?.tags && extra.tags.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-border pt-6">
              <span className="text-xs font-semibold text-muted-foreground">Từ khóa:</span>
              {extra.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-frame-border bg-paper-chip px-3 py-1 text-xs font-medium text-ink-muted"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <Button asChild variant="outline" size="sm">
              <Link to="/news">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Quay lại danh sách tin tức
              </Link>
            </Button>
            <Button asChild size="sm" className="antique-btn antique-btn-primary rounded-[3px] px-4">
              <Link to="/artworks">
                Xem Bộ sưu tập tranh Đông Hồ
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </article>

        {related.length > 0 && (
          <section className="mt-16 border-t border-border pt-12">
            <p className="editorial-eyebrow text-primary">Đọc tiếp cùng chuyên mục</p>
            <h2 className="mt-2 font-serif text-2xl font-semibold">Tin tức làng nghề khác</h2>
            <div className="mt-7 grid gap-6 sm:grid-cols-3">
              {related.map((item) => {
                const itemExtra = NEWS_EXTRA_BY_SLUG[item.slug]
                return (
                  <article
                    key={item.id}
                    className="group overflow-hidden rounded-xl border border-frame-border bg-card transition-shadow hover:shadow-md"
                  >
                    <Link to={`/news/${item.slug}`} className="flex h-full flex-col">
                      <img
                        src={itemExtra?.coverUrl ?? siteImage('craft/step-diep-paper.webp')}
                        alt={item.title}
                        width={400}
                        height={240}
                        loading="lazy"
                        className="aspect-[16/10] w-full object-cover"
                      />
                      <div className="flex flex-1 flex-col p-4">
                        <span className="text-[11px] font-semibold text-primary">
                          {itemExtra?.category ?? 'Tin làng nghề'}
                        </span>
                        <h3 className="mt-1.5 font-serif text-base font-bold leading-snug text-ink-warm group-hover:text-primary">
                          {item.title}
                        </h3>
                        <time
                          dateTime={item.publishedAt ?? item.createdAt}
                          className="mt-auto pt-3 text-[11px] text-muted-foreground tabular-nums"
                        >
                          {formatDate(item.publishedAt ?? item.createdAt)}
                        </time>
                      </div>
                    </Link>
                  </article>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
