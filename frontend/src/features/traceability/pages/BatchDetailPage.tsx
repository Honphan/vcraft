import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { StepTimeline } from '../components/StepTimeline'
import { useBatch, useBatchQr } from '../hooks'

export default function BatchDetailPage() {
  const { id = '' } = useParams()
  const batch = useBatch(id)
  const qr = useBatchQr(id)

  return (
    <QueryState query={batch}>
      {(b) => (
        <>
          <PageHeader
            title={`Lô ${b.batchCode}`}
            description={`${b.artwork?.title} · ${b.quantity} bản`}
            actions={
              <Button asChild variant="outline">
                <Link to={`/trace/${b.batchCode}`} target="_blank">
                  Xem trang công khai
                </Link>
              </Button>
            }
          />
          <div className="grid gap-10 lg:grid-cols-[1fr_280px]">
            <section>
              <h2 className="mb-4 text-lg font-semibold">Nhật ký công đoạn</h2>
              {/* TODO: form thêm công đoạn (useAddStep) + upload ảnh minh chứng cho từng công đoạn */}
              <StepTimeline steps={b.steps ?? []} />
            </section>
            <aside className="space-y-3">
              <h2 className="text-lg font-semibold">Mã QR của lô</h2>
              {qr.data ? (
                <>
                  <img src={qr.data} alt={`QR lô ${b.batchCode}`} className="w-full rounded-lg border bg-white p-2" />
                  <Button asChild className="w-full">
                    <a href={qr.data} download={`qr-${b.batchCode}.png`}>
                      Tải ảnh QR
                    </a>
                  </Button>
                </>
              ) : (
                <Skeleton className="aspect-square w-full" />
              )}
            </aside>
          </div>
        </>
      )}
    </QueryState>
  )
}
