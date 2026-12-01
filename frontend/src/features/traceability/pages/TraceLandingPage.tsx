import { Link, useParams } from 'react-router-dom'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatDate, imageVariant } from '@/lib/format'
import { StepTimeline } from '../components/StepTimeline'
import { useTrace } from '../hooks'

/** Trang hiện ra khi khách quét mã QR trên tranh: /trace/:batchCode */
export default function TraceLandingPage() {
  const { batchCode = '' } = useParams()
  const trace = useTrace(batchCode)

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <QueryState query={trace}>
        {(t) => (
          <article>
            <header className="text-center">
              <p className="text-sm tracking-[0.3em] text-primary uppercase">Hành trình của lô tranh</p>
              <h1 className="mt-2 text-3xl font-bold md:text-5xl">{t.artwork.title}</h1>
              <p className="mt-2 text-muted-foreground">
                Lô <span className="font-mono">{t.batchCode}</span> · {t.quantity} bản ·{' '}
                <StatusBadge status={t.status} />
              </p>
            </header>

            {t.artwork.coverUrl && (
              <img
                src={imageVariant(t.artwork.coverUrl, 'large')}
                alt={t.artwork.title}
                className="mt-8 w-full rounded-lg object-cover"
              />
            )}

            <section className="mt-10 rounded-lg bg-card p-6">
              <h2 className="text-xl font-semibold">Người làm ra bức tranh</h2>
              <p className="mt-2">
                Nghệ nhân <strong>{t.artwork.workshop.owner.fullName}</strong> –{' '}
                <Link to={`/workshops/${t.artwork.workshop.slug}`} className="text-primary hover:underline">
                  {t.artwork.workshop.name}
                </Link>
              </p>
              {t.artwork.workshop.story && <p className="mt-3 text-muted-foreground">{t.artwork.workshop.story}</p>}
            </section>

            <section className="mt-10">
              <h2 className="mb-6 text-xl font-semibold">
                Từ {formatDate(t.startedAt)} đến {formatDate(t.completedAt)}
              </h2>
              <StepTimeline steps={t.steps} />
            </section>
          </article>
        )}
      </QueryState>
    </div>
  )
}
