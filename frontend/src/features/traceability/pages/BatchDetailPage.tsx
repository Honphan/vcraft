import { ImagePlus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ImageUploader } from '@/components/common/ImageUploader'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getErrorMessage } from '@/lib/api-client'
import { BatchStatus, LABELS } from '@/types/enums'
import { AddStepDialog } from '../components/AddStepDialog'
import { StepTimeline } from '../components/StepTimeline'
import {
  useBatch,
  useBatchQr,
  useRemoveStep,
  useUpdateBatch,
  useUploadStepImages,
} from '../hooks'

const BATCH_STATUSES: BatchStatus[] = [
  BatchStatus.PLANNED,
  BatchStatus.IN_PROGRESS,
  BatchStatus.COMPLETED,
]

/** Giới hạn ảnh minh chứng trên mỗi công đoạn theo backend (`STEP_IMAGE_LIMIT = 6`). */
const STEP_IMAGE_LIMIT = 6

export default function BatchDetailPage() {
  const { id = '' } = useParams()
  const batch = useBatch(id)
  const qr = useBatchQr(id)
  const updateBatch = useUpdateBatch(id)
  const removeStep = useRemoveStep(id)
  const uploadStepImages = useUploadStepImages(id)

  const [expandedStepId, setExpandedStepId] = useState<string | null>(null)
  const [confirmComplete, setConfirmComplete] = useState(false)
  const [confirmDeleteStepId, setConfirmDeleteStepId] = useState<string | null>(null)

  async function handleStatusChange(status: BatchStatus) {
    try {
      await updateBatch.mutateAsync({ status })
      setConfirmComplete(false)
      toast.success(`Đã chuyển trạng thái lô sang "${LABELS[status]}"`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  async function handleVisibilityToggle(publicVisible: boolean) {
    try {
      await updateBatch.mutateAsync({ publicVisible })
      toast.success(publicVisible ? 'Đã bật công khai trang truy xuất QR' : 'Đã tạm ẩn trang truy xuất QR')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  async function handleRemoveStep(stepId: string) {
    try {
      await removeStep.mutateAsync(stepId)
      setConfirmDeleteStepId(null)
      if (expandedStepId === stepId) setExpandedStepId(null)
      toast.success('Đã xoá công đoạn')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <QueryState query={batch}>
      {(b) => (
        <>
          <PageHeader
            title={`Lô ${b.batchCode}`}
            description={`${b.artwork?.title ?? 'Tác phẩm'} · ${b.quantity.toLocaleString('vi-VN')} bản`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={b.status} />
                <Button asChild variant="outline">
                  <Link to={`/trace/${b.batchCode}`} target="_blank">
                    Xem trang công khai
                  </Link>
                </Button>
              </div>
            }
          />

          <div className="mb-8 flex flex-wrap items-center gap-6 rounded-lg border bg-card p-4 text-sm">
            <label className="flex items-center gap-2">
              <span className="font-medium text-muted-foreground">Trạng thái lô:</span>
              <select
                aria-label="Trạng thái lô sản xuất"
                value={b.status}
                disabled={updateBatch.isPending || b.status === BatchStatus.COMPLETED}
                onChange={(e) => {
                  const next = e.target.value as BatchStatus
                  // Hoàn thành sẽ khoá nhật ký nên phải hỏi lại
                  if (next === BatchStatus.COMPLETED) setConfirmComplete(true)
                  else void handleStatusChange(next)
                }}
                className="h-8 rounded-md border border-input bg-background px-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                {BATCH_STATUSES.map((st, i) => (
                  // Trạng thái chỉ đi tới, không quay lại bước trước
                  <option key={st} value={st} disabled={i < BATCH_STATUSES.indexOf(b.status)}>
                    {LABELS[st]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={b.publicVisible}
                disabled={updateBatch.isPending}
                onChange={(e) => void handleVisibilityToggle(e.target.checked)}
                className="accent-primary"
              />
              <span>Công khai khi khách quét mã QR</span>
            </label>

            {!b.publicVisible && (
              <span className="text-xs text-muted-foreground">
                (Trang công khai đang ẩn — khách quét QR sẽ không xem được cho tới khi bật lại)
              </span>
            )}
          </div>

          {confirmComplete && b.status !== BatchStatus.COMPLETED && (
            <div role="alert" className="mb-8 space-y-3 rounded-lg border border-hoe bg-hoe/15 p-4 text-sm">
              {b.steps?.length ? (
                <p>
                  <strong>Hoàn thành lô này?</strong> Nhật ký sẽ khoá lại, không thêm, sửa hay xoá công đoạn được nữa.
                </p>
              ) : (
                <p>Cần ghi ít nhất một công đoạn trước khi hoàn thành lô.</p>
              )}
              <div className="flex gap-2">
                {Boolean(b.steps?.length) && (
                  <Button
                    size="sm"
                    disabled={updateBatch.isPending}
                    onClick={() => void handleStatusChange(BatchStatus.COMPLETED)}
                  >
                    Hoàn thành và khoá nhật ký
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setConfirmComplete(false)}>
                  Quay lại
                </Button>
              </div>
            </div>
          )}

          <div className="grid gap-10 lg:grid-cols-[1fr_280px]">
            <section>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Nhật ký công đoạn</h2>
                {b.status === BatchStatus.COMPLETED ? (
                  <p className="text-sm text-muted-foreground">Lô đã hoàn thành, nhật ký đã khoá</p>
                ) : (
                  <AddStepDialog batchId={b.id} />
                )}
              </div>

              <StepTimeline
                steps={b.steps ?? []}
                renderStepFooter={(step) => {
                  if (b.status === BatchStatus.COMPLETED) return null
                  const isUploadOpen = expandedStepId === step.id
                  const isConfirmingDelete = confirmDeleteStepId === step.id
                  const existingImagesCount = step.images?.length ?? 0
                  const remainingImageSlots = Math.max(0, STEP_IMAGE_LIMIT - existingImagesCount)
                  return (
                    <div className="mt-3 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setExpandedStepId(isUploadOpen ? null : step.id)}
                        >
                          <ImagePlus className="size-3.5" aria-hidden="true" />
                          {isUploadOpen ? 'Đóng tải ảnh' : 'Thêm ảnh minh chứng'}
                        </Button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={removeStep.isPending}
                              onClick={() => void handleRemoveStep(step.id)}
                            >
                              Xác nhận xoá
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={removeStep.isPending}
                              onClick={() => setConfirmDeleteStepId(null)}
                            >
                              Huỷ
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => setConfirmDeleteStepId(step.id)}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            Xoá công đoạn
                          </Button>
                        )}
                      </div>

                      {isUploadOpen && (
                        <div className="rounded-lg border border-border/80 bg-muted/30 p-4">
                          <p className="mb-2 text-xs font-medium text-muted-foreground">
                            Tải ảnh minh chứng cho công đoạn “{step.title}” ({existingImagesCount}/
                            {STEP_IMAGE_LIMIT} ảnh)
                          </p>
                          {remainingImageSlots === 0 ? (
                            <p className="text-sm text-muted-foreground">
                              Công đoạn này đã đủ tối đa {STEP_IMAGE_LIMIT} ảnh minh chứng.
                            </p>
                          ) : (
                            <ImageUploader
                              maxFiles={remainingImageSlots}
                              hint="JPEG, PNG hoặc WebP tĩnh · 400–6000 px mỗi cạnh · tối đa 20 MP và 10 MB/ảnh"
                              isUploading={uploadStepImages.isPending}
                              onUpload={async (files) => {
                                try {
                                  await uploadStepImages.mutateAsync({ stepId: step.id, files })
                                  toast.success(`Đã tải lên ${files.length} ảnh minh chứng`)
                                  setExpandedStepId(null)
                                } catch (err) {
                                  toast.error(getErrorMessage(err))
                                  throw err
                                }
                              }}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  )
                }}
              />
            </section>

            <aside className="space-y-3">
              <h2 className="text-lg font-semibold">Mã QR của lô</h2>
              {qr.data ? (
                <>
                  <img
                    src={qr.data}
                    alt={`QR lô ${b.batchCode}`}
                    className="w-full rounded-lg border bg-diep p-2"
                  />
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
