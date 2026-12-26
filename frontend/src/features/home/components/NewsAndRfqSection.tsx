import type { UseQueryResult } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, Clock, MapPin, QrCode, Send } from 'lucide-react'
import { QueryState } from '@/components/common/QueryState'
import { NEWS_EXTRA_BY_SLUG } from '@/data/editorial'
import { newsCoverUrl } from '@/features/news/cover'
import { formatDate } from '@/lib/format'
import type { NewsPost, Paginated } from '@/types/api'
import { siteImage } from '@/lib/siteImage'

export function NewsAndRfqSection({ query }: { query: UseQueryResult<Paginated<NewsPost>> }) {
  return (
    <div className="mt-20 grid items-start gap-12 border-t border-border pt-16 lg:grid-cols-12 lg:gap-16">
      <div className="space-y-8 lg:col-span-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="editorial-eyebrow text-primary">Bản tin Ban Quản lý làng nghề</p>
            <h2 className="mt-2 font-serif text-3xl font-semibold">
              Sinh hoạt &amp; tin tức cộng đồng
            </h2>
          </div>
          <Link
            to="/news"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            Xem tất cả tin tức
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Địa chỉ làng nghề</p>
            <p className="mt-1.5 text-sm font-medium text-foreground">
              Song Hồ, Thuận Thành, Bắc Ninh (cách Hà Nội 35 km)
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <Clock className="size-4 text-primary" aria-hidden="true" />
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Giờ đón khách</p>
            <p className="mt-1.5 text-sm font-medium text-foreground">
              08:00 – 17:30 hằng ngày tại các xưởng mở cửa
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <QrCode className="size-4 text-primary" aria-hidden="true" />
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Truy xuất lô in</p>
            <p className="mt-1.5 text-sm font-medium text-foreground">
              Quét mã QR công khai xem đủ 5 công đoạn làm tranh
            </p>
          </div>
        </div>

        <QueryState query={query} isEmpty={(d) => d.items.length === 0} empty="Chưa có tin tức nào">
          {(data) => (
            <div className="space-y-4">
              {data.items.map((post) => {
                const extra = NEWS_EXTRA_BY_SLUG[post.slug]
                return (
                  <article
                    key={post.id}
                    className="group rounded-xl border border-border bg-card transition-colors hover:border-frame-border-hover"
                  >
                <Link
                  to={`/news/${post.slug}`}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
                >
                      <img
                        src={newsCoverUrl(post, 'medium') ?? siteImage('craft/workshop-courtyard.webp')}
                        alt={post.title}
                        width={160}
                        height={110}
                        loading="lazy"
                        className="aspect-[16/10] w-full shrink-0 rounded-lg object-cover sm:w-36"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground">
                      <span className="font-semibold text-primary">
                        {extra?.category ?? 'Tin làng nghề'}
                      </span>
                          <time
                            dateTime={post.publishedAt ?? post.createdAt}
                            className="inline-flex items-center gap-1 tabular-nums"
                          >
                            <Calendar className="size-3" aria-hidden="true" />
                            {formatDate(post.publishedAt ?? post.createdAt)}
                          </time>
                        </div>
                        <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                          {post.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 font-sans text-base leading-[1.6] text-foreground/80">
                          {extra?.excerpt ?? post.body}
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

      <div className="lg:col-span-5 lg:mt-12">
        <div className="rounded-2xl border border-border bg-card p-7 shadow-[0_20px_45px_rgba(27,23,22,0.08)] sm:p-10">
          <p className="editorial-eyebrow text-primary">Đặt in sỉ &amp; điều phối lô lớn</p>
          <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug sm:text-3xl">
            Cần đặt 100 – 1.000 bản tranh kèm mã QR?
          </h3>
          <p className="mt-3 font-sans text-[17px] leading-[1.6] text-foreground/80">
            Gửi một yêu cầu báo giá (RFQ) duy nhất — các hộ nghệ nhân đủ năng lực sẽ gửi đơn giá, số lượng đáp ứng và hạn giao minh bạch. Đơn hàng lớn được Ban Quản lý điều phối giữa nhiều xưởng để đảm bảo chất lượng thủ công.
          </p>

          <dl className="mt-6 space-y-3 border-y border-border py-5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-xs font-medium text-muted-foreground">Tối thiểu đặt sỉ</dt>
              <dd className="font-medium text-foreground">Từ 10 – 50 bản / mẫu</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-xs font-medium text-muted-foreground">Truy xuất nguồn gốc</dt>
              <dd className="font-medium text-foreground">Tem QR công khai theo lô</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-xs font-medium text-muted-foreground">Điều phối nhiều xưởng</dt>
              <dd className="font-medium text-foreground">Hỗ trợ bởi Ban Quản lý</dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-col gap-3">
            <Link
              to="/buyer/rfqs/new"
              className="antique-btn antique-btn-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[3px] px-6 py-3.5 text-sm font-medium"
            >
              <Send className="size-4" aria-hidden="true" />
              Tạo yêu cầu báo giá (RFQ)
            </Link>
            <p className="text-center font-serif text-xs italic text-muted-foreground">
              Mỗi ấn bản đều in tay trên giấy dó quét điệp truyền thống tại Song Hồ.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
