import { ArrowRight, Calendar, Clock, MapPin, QrCode, ShieldCheck, UserRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePageTitle } from '@/hooks/usePageTitle'
import { getErrorMessage, isNotFound } from '@/lib/api-client'
import { formatDate, imageVariant } from '@/lib/format'
import { StepTimeline } from '../components/StepTimeline'
import { BatchStatus } from '@/types/enums'
import { useTrace } from '../hooks'

/** Trang hiện ra khi khách quét mã QR trên tranh: /trace/:batchCode */
export default function TraceLandingPage() {
  const { batchCode = '' } = useParams()
  const trace = useTrace(batchCode)
  const failed = trace.isError && !isNotFound(trace.error)
  usePageTitle(trace.data ? `${trace.data.artwork.title}, lô ${trace.data.batchCode}` : `Tra cứu lô ${batchCode}`)

  return (
    <div className="bg-background py-8 sm:py-14">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {trace.isPending ? (
          <div className="space-y-6" aria-busy="true" aria-label="Đang tải nhật ký lô tranh">
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="aspect-[4/3] w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : trace.isError || !trace.data ? (
          <section className="woodblock-frame p-6 text-center sm:p-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-destructive/30 bg-destructive/10 px-3.5 py-1 text-xs font-semibold text-destructive">
              <QrCode className="size-3.5" aria-hidden="true" />
              Mã lô {batchCode || 'không xác định'}
            </div>
            <h1
              id="main-content"
              tabIndex={-1}
              className="mt-4 font-serif text-2xl font-semibold text-foreground sm:text-3xl"
            >
              {failed ? 'Chưa tải được nhật ký lô tranh' : 'Không tìm thấy nhật ký lô tranh'}
            </h1>
            <p role="alert" className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
              {trace.isError
                ? getErrorMessage(trace.error)
                : 'Mã lô chưa được công khai hoặc không tồn tại trên hệ thống.'}
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              {failed && (
                <Button className="w-full sm:w-auto" onClick={() => void trace.refetch()}>
                  Thử lại
                </Button>
              )}
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link to="/">Quay về trang chủ</Link>
              </Button>
              <Button asChild variant={failed ? 'outline' : 'default'} className="w-full sm:w-auto">
                <Link to="/artworks">Khám phá bộ sưu tập tranh</Link>
              </Button>
            </div>
          </section>
        ) : (
          (() => {
            const t = trace.data
            // Chỉ gọi là chứng thực khi lô đã làm xong và có nhật ký để đối chiếu
            const certified = t.status === BatchStatus.COMPLETED && t.steps.length > 0
            const quantity = t.quantity.toLocaleString('vi-VN')
            return (
              <article className="space-y-6 sm:space-y-8">
                {/* Chứng nhận lô tranh */}
                <header className="woodblock-frame relative overflow-hidden p-5 text-center sm:p-8">
                  {certified ? (
                    <div className="inline-flex items-center gap-2 rounded-full border border-cham/30 bg-cham-soft px-3.5 py-1 text-xs font-semibold text-cham">
                      <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                      Chứng thực nguồn gốc · Làng tranh Đông Hồ
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-full border border-hoe bg-hoe/15 px-3.5 py-1 text-xs font-semibold text-foreground">
                      <Clock className="size-4 shrink-0" aria-hidden="true" />
                      Lô chưa hoàn thành, nhật ký còn được bổ sung
                    </div>
                  )}

                  <h1
                    id="main-content"
                    tabIndex={-1}
                    className="mt-4 font-serif text-2xl font-semibold leading-tight text-foreground sm:text-4xl lg:text-5xl"
                  >
                    {t.artwork.title}
                  </h1>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-sm text-muted-foreground sm:gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-frame-border bg-paper-card px-2.5 py-1 font-mono text-xs font-medium text-ink-warm">
                      <QrCode className="size-3.5 text-primary" aria-hidden="true" />
                      {t.batchCode}
                    </span>
                    <span>{certified ? `${quantity} bản in thủ công` : `Dự kiến ${quantity} bản`}</span>
                    <StatusBadge status={t.status} />
                  </div>

                  {(t.startedAt || t.completedAt) && (
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      {t.startedAt ? `Bắt đầu ${formatDate(t.startedAt)}` : 'Đã lên kế hoạch'}
                      {t.completedAt ? ` · Hoàn thiện ${formatDate(t.completedAt)}` : ''}
                    </p>
                  )}
                </header>

                {/* Hình ảnh tác phẩm */}
                {t.artwork.coverUrl && (
                  <figure className="woodblock-frame overflow-hidden p-2.5 sm:p-3">
                    <img
                      src={imageVariant(t.artwork.coverUrl, 'large')}
                      alt={t.artwork.title}
                      className="max-h-[520px] w-full rounded-lg bg-paper-mat object-contain p-2"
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
                <section className="woodblock-frame p-5 sm:p-7">
                  <p className="editorial-eyebrow text-primary">Xuất xứ chế tác</p>
                  <h2 className="mt-1 font-serif text-xl font-semibold sm:text-2xl">
                    Người làm ra bức tranh
                  </h2>

                  <div className="mt-4 space-y-2 text-sm">
                    <p className="flex items-start gap-2">
                      <UserRound className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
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

                  <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
                    <Button asChild size="sm" variant="outline" className="min-h-10 w-full sm:w-auto">
                      <Link to={`/workshops/${t.artwork.workshop.slug}`}>Thăm hồ sơ xưởng</Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost" className="min-h-10 w-full sm:w-auto">
                      <Link to="/map">Xem trên bản đồ làng</Link>
                    </Button>
                  </div>
                </section>

                {/* Nhật ký công đoạn */}
                <section className="woodblock-frame p-5 sm:p-7">
                  <p className="editorial-eyebrow text-primary">Nhật ký sản xuất minh bạch</p>
                  <h2 className="mt-1 mb-6 font-serif text-xl font-semibold sm:text-2xl">
                    Hành trình từng công đoạn
                  </h2>
                  <StepTimeline steps={t.steps} />
                </section>
              </article>
            )
          })()
        )}
      </div>
    </div>
  )
}
