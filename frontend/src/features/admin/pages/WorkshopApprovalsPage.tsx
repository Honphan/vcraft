import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAdminWorkshops, useReviewWorkshop, useVerifyCertificate } from '@/features/workshops/hooks'
import { usePageParam } from '@/hooks/usePageParam'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, imageVariant } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Workshop, WorkshopCertificate } from '@/types/api'
import { LABELS, WorkshopApproval } from '@/types/enums'

const TABS = [WorkshopApproval.PENDING, WorkshopApproval.APPROVED, WorkshopApproval.REJECTED]

function CertificateRow({ certificate }: { certificate: WorkshopCertificate }) {
  const verify = useVerifyCertificate()
  const verified = Boolean(certificate.verifiedAt)
  return (
    <li className="flex flex-wrap items-center gap-3 py-2 text-sm">
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-medium">{certificate.name}</p>
        <p className="text-muted-foreground">
          {certificate.issuer}
          {certificate.issuedOn && ` · cấp ngày ${formatDate(certificate.issuedOn)}`}
        </p>
      </div>
      {certificate.imageUrl ? (
        <a
          href={imageVariant(certificate.imageUrl, 'large')}
          target="_blank"
          rel="noreferrer"
          className="text-primary underline"
        >
          Xem ảnh
        </a>
      ) : (
        <span className="text-muted-foreground">Chưa có ảnh</span>
      )}
      <Badge variant={verified ? 'secondary' : 'outline'}>{verified ? 'Đã xác minh' : 'Chưa xác minh'}</Badge>
      <Button
        size="sm"
        variant="outline"
        disabled={verify.isPending}
        onClick={() =>
          verify.mutateAsync({ id: certificate.id, verified: !verified }).then(
            () => toast.success(verified ? 'Đã bỏ xác minh' : 'Đã xác minh chứng nhận'),
            (err) => toast.error(getErrorMessage(err)),
          )
        }
      >
        {verified ? 'Bỏ xác minh' : 'Xác minh'}
      </Button>
    </li>
  )
}

function WorkshopItem({ workshop: w }: { workshop: Workshop }) {
  const review = useReviewWorkshop()
  const isApproved = w.approvalStatus === WorkshopApproval.APPROVED
  const hasDetails = Boolean(w.story || w.images?.length || w.certificates?.length)

  return (
    <li className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1 basis-60">
          <p className="font-medium">{w.name}</p>
          <p className="text-sm break-words text-muted-foreground">
            {w.owner?.fullName} · {w.owner?.email} · đăng ký {formatDate(w.createdAt)}
          </p>
          {w.address && <p className="text-sm text-muted-foreground">{w.address}</p>}
          {w.reviewNote && <p className="mt-1 text-sm">Lý do từ chối: {w.reviewNote}</p>}
        </div>
        <StatusBadge status={w.approvalStatus} />
        <div className="flex gap-2">
          {!isApproved && (
            <Button
              size="sm"
              disabled={review.isPending}
              onClick={() =>
                review.mutateAsync({ id: w.id, status: WorkshopApproval.APPROVED }).then(
                  () => toast.success('Đã duyệt xưởng'),
                  (err) => toast.error(getErrorMessage(err)),
                )
              }
            >
              Duyệt
            </Button>
          )}
          {w.approvalStatus !== WorkshopApproval.REJECTED && (
            <ConfirmDialog
              trigger={
                <Button size="sm" variant={isApproved ? 'outline' : 'destructive'}>
                  {isApproved ? 'Thu hồi duyệt' : 'Từ chối'}
                </Button>
              }
              title={isApproved ? 'Thu hồi duyệt xưởng?' : 'Từ chối hồ sơ xưởng?'}
              description={
                isApproved
                  ? 'Xưởng và tranh của xưởng sẽ bị ẩn khỏi trang công khai. Chủ xưởng sẽ thấy lý do bạn ghi.'
                  : 'Chủ xưởng sẽ thấy lý do bạn ghi để sửa hồ sơ và gửi duyệt lại.'
              }
              reason={{ label: 'Lý do', required: true }}
              confirmLabel={isApproved ? 'Thu hồi duyệt' : 'Từ chối hồ sơ'}
              onConfirm={(note) =>
                review
                  .mutateAsync({ id: w.id, status: WorkshopApproval.REJECTED, note })
                  .then(() => toast.success(isApproved ? 'Đã thu hồi duyệt' : 'Đã từ chối hồ sơ'))
              }
            />
          )}
        </div>
      </div>
      {hasDetails && (
        <details>
          <summary className="cursor-pointer text-sm text-primary">Xem hồ sơ và chứng nhận</summary>
          <div className="space-y-4 pt-3">
            {w.story && <p className="max-w-3xl text-sm whitespace-pre-line">{w.story}</p>}
            {Boolean(w.images?.length) && (
              <ul className="flex flex-wrap gap-2">
                {w.images?.map((image, i) => (
                  <li key={image.id}>
                    <a href={imageVariant(image.url, 'large')} target="_blank" rel="noreferrer">
                      <img
                        src={imageVariant(image.url, 'thumb')}
                        alt={image.alt ?? `${w.name}, ảnh ${i + 1}`}
                        loading="lazy"
                        className="size-24 rounded-md object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {Boolean(w.certificates?.length) && (
              <div>
                <h3 className="text-sm font-semibold">Chứng nhận chất lượng</h3>
                <ul className="divide-y">
                  {w.certificates?.map((c) => (
                    <CertificateRow key={c.id} certificate={c} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}
    </li>
  )
}

export default function WorkshopApprovalsPage() {
  const { page, setPage, params, setFilter } = usePageParam()
  const tab = TABS.find((t) => t === params.get('status')) ?? WorkshopApproval.PENDING
  const workshops = useAdminWorkshops({ approvalStatus: tab, page, limit: 20 })

  return (
    <>
      <PageHeader
        title="Kiểm duyệt xưởng"
        description="Xác minh đúng hộ trong làng trước khi cho trưng bày, tránh hàng nhái trà trộn"
      />
      <div role="group" aria-label="Lọc theo trạng thái duyệt" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setFilter('status', t === WorkshopApproval.PENDING ? undefined : t)}
            className={cn('rounded-full border px-4 py-1.5 text-sm', tab === t && 'border-primary bg-primary/10 text-primary')}
          >
            {LABELS[t]}
          </button>
        ))}
      </div>
      <QueryState query={workshops} isEmpty={(d) => d.items.length === 0} empty="Không có xưởng nào">
        {(data) => (
          <>
            <ul className="divide-y rounded-lg border">
              {data.items.map((w) => (
                <WorkshopItem key={w.id} workshop={w} />
              ))}
            </ul>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onPageChange={setPage}
              label="xưởng"
              unit="xưởng"
            />
          </>
        )}
      </QueryState>
    </>
  )
}
