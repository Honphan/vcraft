import { ArrowRight, Calendar, MapPin, QrCode, ShieldCheck, UserRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate, imageVariant } from '@/lib/format'
import { StepTimeline } from '../components/StepTimeline'
import { useTrace } from '../hooks'

/** Trang hiện ra khi khách quét mã QR trên tranh: /trace/:batchCode */
export default function TraceLandingPage() {
  const { batchCode = '' } = useParams()
  const trace = useTrace(batchCode)

  return (
    <div className="bg-background py-10 sm:py-14">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <QueryState query={trace}>
          {(t) => (
            <article className="space-y-8">
              {/* Chứng nhận lô tranh */}
              <header className="woodblock-frame relative overflow-hidden p-6 text-center sm:p-8">
                <div className="inline-flex items-center gap-2 rounded-full border border-cham/30 bg-cham-soft px-3.5 py-1 text-xs font-semibold text-cham">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Chứng thực nguồn gốc · Làng tranh Đông Hồ
                </div>

                <h1
                  id="main-content"
                  tabIndex={-1}
                  className="mt-4 font-serif text-3xl font-semibold leading-tight text-foreground sm:text-5xl"
                >
                  {t.artwork.title}
                </h1>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-frame-border bg-paper-card px-2.5 py-1 font-mono text-xs font-medium text-ink-warm">
                    <QrCode className="size-3.5 text-primary" aria-hidden="true" />
                    {t.batchCode}
                  </span>
                  <span>{t.quantity.toLocaleString('vi-VN')} bản in thủ công</span>
                  <StatusBadge status={t.status} />
                </div>

                {(t.startedAt || t.completedAt) && (
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="size-3.5 text-primary" aria-hidden="true" />
                    {t.startedAt ? `Bắt đầu ${formatDate(t.startedAt)}` : 'Đã lên kế hoạch'}
                    {t.completedAt ? ` · Hoàn thiện ${formatDate(t.completedAt)}` : ''}
                  </p>
                )}
              </header>

              {/* Hình ảnh tác phẩm */}
              {t.artwork.coverUrl && (
                <figure className="woodblock-frame overflow-hidden p-3">
                  <img
                    src={imageVariant(t.artwork.coverUrl, 'large')}
                    alt={t.artwork.title}
                    className="max-h-[480px] w-full rounded-lg bg-paper-mat object-cover"
                  />
                  <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                    <span>
                      {[t.artwork.paperType, t.artwork.technique].filter(Boolean).join(' · ') ||
                        'Tranh khắc gỗ dân gian Đông Hồ'}
                    </span>
                    <Link
                      to={`/artworks/${t.artwork.slug}`}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      Xem thông tin tác phẩm <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </figcaption>
                </figure>
              )}

              {/* Thông tin nghệ nhân & xưởng */}
              <section className="woodblock-frame p-6 sm:p-7">
                <p className="editorial-eyebrow text-primary">Xuất xứ chế tác</p>
                <h2 className="mt-1 font-serif text-2xl font-semibold">Người làm ra bức tranh</h2>

                <div className="mt-4 space-y-2 text-sm">
                  <p className="flex items-center gap-2">
                    <UserRound className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>
                      Nghệ nhân <strong>{t.artwork.workshop.owner.fullName}</strong> –{' '}
                      <Link
                        to={`/workshops/${t.artwork.workshop.slug}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {t.artwork.workshop.name}
                      </Link>
                    </span>
                  </p>
                  {t.artwork.workshop.address && (
                    <p className="flex items-start gap-2 text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-cham" aria-hidden="true" />
                      <span>{t.artwork.workshop.address}</span>
                    </p>
                  )}
                </div>

                {t.artwork.workshop.story && (
                  <p className="mt-4 leading-relaxed text-muted-foreground">
                    {t.artwork.workshop.story}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap gap-3">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/workshops/${t.artwork.workshop.slug}`}>Thăm hồ sơ xưởng</Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link to="/map">Xem trên bản đồ làng</Link>
                  </Button>
                </div>
              </section>

              {/* Nhật ký công đoạn */}
              <section className="woodblock-frame p-6 sm:p-7">
                <p className="editorial-eyebrow text-primary">Nhật ký sản xuất minh bạch</p>
                <h2 className="mt-1 mb-6 font-serif text-2xl font-semibold">
                  Hành trình từng công đoạn
                </h2>
                <StepTimeline steps={t.steps} />
              </section>
            </article>
          )}
        </QueryState>
      </div>
    </div>
  )
}
