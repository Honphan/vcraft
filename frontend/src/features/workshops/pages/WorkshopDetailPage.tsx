import { Award, Clock, Map, MapPin, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ImageGallery } from '@/components/common/ImageGallery'
import { PageError } from '@/components/common/PageMessage'
import { EmptyState } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ArtworkCard } from '@/features/artworks/components/ArtworkCard'
import { usePageTitle } from '@/hooks/usePageTitle'
import { formatDate, imageVariant } from '@/lib/format'
import { WorkshopApproval } from '@/types/enums'
import { useWorkshop } from '../hooks'

export default function WorkshopDetailPage() {
  const { slug = '' } = useParams()
  const workshopQuery = useWorkshop(slug)

  const workshop = workshopQuery.data
  usePageTitle(workshop?.name)

  return (
    <div className="bg-background py-10 lg:py-14">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
        {workshopQuery.isLoading ? (
          <div className="grid gap-10 md:grid-cols-2">
            <Skeleton className="aspect-[4/3] w-full rounded-xl" />
            <div className="space-y-4">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          </div>
        ) : !workshop ? (
          <PageError
            error={workshopQuery.error}
            onRetry={() => void workshopQuery.refetch()}
            notFoundTitle="Không tìm thấy xưởng tranh"
            notFoundText="Hồ sơ xưởng có thể chưa được công bố hoặc đường dẫn không còn tồn tại."
            action={
              <Button asChild variant="outline">
                <Link to="/workshops">Xem danh sách các xưởng tranh</Link>
              </Button>
            }
          />
        ) : (
          <>
            <nav aria-label="Đường dẫn trang" className="text-xs font-medium text-muted-foreground">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link to="/" className="hover:text-primary">
                    Trang chủ
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link to="/workshops" className="hover:text-primary">
                    Các xưởng tranh
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-foreground">
                  {workshop.name}
                </li>
              </ol>
            </nav>

            <div className="mt-6 grid gap-10 lg:grid-cols-[1.05fr_1fr]">
              <div className="woodblock-frame overflow-hidden p-3">
                <ImageGallery images={workshop.images ?? []} title={workshop.name} showCaption />
              </div>

              <div className="flex flex-col">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="editorial-eyebrow text-primary">
                    {workshop.owner?.fullName ?? 'Hộ nghệ nhân làng Đông Hồ'}
                  </p>
                  {workshop.visitingEnabled ? (
                    <Badge className="bg-cham text-diep">Đón khách tham quan</Badge>
                  ) : (
                    <Badge variant="secondary">Chưa đón khách tham quan</Badge>
                  )}
                </div>

                <h1
                  id="main-content"
                  tabIndex={-1}
                  className="mt-2 font-serif text-[clamp(2rem,1.4rem+1.8vw,3rem)] font-semibold leading-[1.18]"
                >
                  {workshop.name}
                </h1>

                <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                  {workshop.address && (
                    <p className="flex items-start gap-2">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{workshop.address}</span>
                    </p>
                  )}
                  {workshop.visitingEnabled && workshop.visitingHours && (
                    <p className="flex items-start gap-2">
                      <Clock className="mt-0.5 size-4 shrink-0 text-cham" aria-hidden="true" />
                      <span>Giờ đón khách: {workshop.visitingHours}</span>
                    </p>
                  )}
                </div>

                {workshop.story && (
                  <p className="mt-6 leading-relaxed whitespace-pre-line text-foreground/90">
                    {workshop.story}
                  </p>
                )}

                <section
                  aria-labelledby="workshop-certification-heading"
                  className="mt-7 rounded-xl border border-frame-border bg-paper-card p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2
                      id="workshop-certification-heading"
                      className="flex items-center gap-2 font-serif text-lg font-semibold text-ink-warm"
                    >
                      <ShieldCheck className="size-5 text-cham" aria-hidden="true" />
                      Chứng nhận chất lượng
                    </h2>
                    {workshop.approvalStatus === WorkshopApproval.APPROVED && (
                      <Badge className="bg-cham-soft text-cham">
                        Xưởng đã được duyệt{workshop.approvedAt ? ` · ${formatDate(workshop.approvedAt)}` : ''}
                      </Badge>
                    )}
                  </div>

                  {workshop.certificates && workshop.certificates.length > 0 ? (
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                      {workshop.certificates.map((c) => (
                        <li key={c.id} className="flex gap-3 rounded-lg border border-border/80 bg-card p-3 text-sm">
                          {c.imageUrl ? (
                            <a
                              href={imageVariant(c.imageUrl, 'large')}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0"
                            >
                              <img
                                src={imageVariant(c.imageUrl, 'thumb')}
                                alt={`Ảnh chứng nhận ${c.name}`}
                                loading="lazy"
                                className="size-14 rounded object-cover"
                              />
                            </a>
                          ) : (
                            <Award className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold break-words text-foreground">{c.name}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {c.issuer}
                              {c.issuedOn && ` · cấp ngày ${formatDate(c.issuedOn)}`}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">
                      Xưởng chưa có chứng nhận nào được ban quản lý xác minh.
                    </p>
                  )}
                </section>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Button asChild variant="outline" className="w-full sm:w-auto">
                    <Link to="/map">
                      <Map className="size-4" aria-hidden="true" />
                      Xem vị trí trên bản đồ làng
                    </Link>
                  </Button>
                  <Button asChild className="w-full sm:w-auto">
                    <Link to="/buyer/rfqs/new">Đặt in sỉ / gửi yêu cầu báo giá</Link>
                  </Button>
                </div>
              </div>
            </div>

            <section className="mt-14 border-t border-border pt-10">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="editorial-eyebrow text-primary">Tác phẩm trưng bày</p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold md:text-3xl">
                    Tác phẩm của xưởng
                  </h2>
                </div>
                <Link to="/artworks" className="text-sm font-medium text-primary hover:underline">
                  Xem toàn bộ bộ sưu tập →
                </Link>
              </div>

              {workshop.artworks && workshop.artworks.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {workshop.artworks.map((a) => (
                    <ArtworkCard
                      key={a.id}
                      artwork={{ ...a, workshop: { id: workshop.id, slug: workshop.slug, name: workshop.name } }}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState>Xưởng chưa trưng bày tác phẩm công khai nào.</EmptyState>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
