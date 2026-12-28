import { zodResolver } from '@hookform/resolvers/zod'
import { Check, CheckCircle2, Clock, Send, XCircle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { CopyButton } from '@/components/common/CopyButton'
import { FormField } from '@/components/common/FormField'
import { ImagePicker } from '@/components/common/ImagePicker'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getErrorMessage } from '@/lib/api-client'
import { formatDateTime, formatVnd } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Order, OrderRefund } from '@/types/api'
import { OrderStatus, PaymentStatus, REFUND_STATUS_LABELS, RefundStatus } from '@/types/enums'
import { isRefundActive, type OrderScope } from '../api'
import {
  useForwardRefund,
  useResolveRefund,
  useReturnRefundToWorkshop,
  useSubmitWorkshopRefund,
} from '../hooks'
import { workshopRefundSubmitSchema, type WorkshopRefundSubmitInput } from '../schemas'
import { RefundImageGallery } from './RefundImageGallery'
import { RefundRequestDialog } from './RefundRequestDialog'

const REFUND_TITLE: Record<RefundStatus, string> = {
  PENDING_ADMIN: 'Yêu cầu hoàn tiền đang chờ Ban quản lý xem xét',
  AWAITING_WORKSHOP: 'Ban quản lý đã chuyển yêu cầu sang xưởng để hoàn tiền',
  WORKSHOP_SUBMITTED: 'Xưởng đã gửi thông tin giao dịch hoàn tiền, chờ Ban quản lý duyệt hoàn tất',
  REFUNDED: 'Đơn hàng đã hoàn tiền hoàn tất',
  REJECTED: 'Yêu cầu hoàn tiền đã bị từ chối',
}

const STEPS: { status: RefundStatus; label: string }[] = [
  { status: RefundStatus.PENDING_ADMIN, label: 'Khách gửi yêu cầu' },
  { status: RefundStatus.AWAITING_WORKSHOP, label: 'BQL chuyển xưởng' },
  { status: RefundStatus.WORKSHOP_SUBMITTED, label: 'Xưởng hoàn tiền' },
  { status: RefundStatus.REFUNDED, label: 'BQL duyệt hoàn tất' },
]

function stepIndex(status: RefundStatus): number {
  switch (status) {
    case RefundStatus.PENDING_ADMIN:
      return 0
    case RefundStatus.AWAITING_WORKSHOP:
      return 1
    case RefundStatus.WORKSHOP_SUBMITTED:
      return 2
    case RefundStatus.REFUNDED:
      return 4
    case RefundStatus.REJECTED:
      return -1
  }
}

function RefundStepper({ status }: { status: RefundStatus }) {
  if (status === RefundStatus.REJECTED) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
        <XCircle className="size-4 shrink-0" aria-hidden="true" />
        <span>Yêu cầu hoàn tiền bị từ chối — đơn hàng tiếp tục xử lý bình thường.</span>
      </div>
    )
  }

  const current = stepIndex(status)
  return (
    <ol aria-label="Tiến trình hoàn tiền" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {STEPS.map((step, i) => {
        const done = i < current
        const active = i === current
        return (
          <li
            key={step.status}
            className={cn(
              'flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs',
              done && 'border-cham/40 bg-cham/10 text-foreground',
              active && 'border-primary bg-primary/10 font-medium text-primary',
              !done && !active && 'border-border bg-muted/30 text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                done && 'bg-cham text-white',
                active && 'bg-primary text-primary-foreground',
                !done && !active && 'bg-muted text-muted-foreground',
              )}
            >
              {done ? <Check className="size-3" aria-hidden="true" /> : i + 1}
            </span>
            <span className="leading-tight">{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function CopyInfoRow({ label, copyValue, children }: { label: string; copyValue?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-medium break-words">{children}</dd>
      </div>
      {copyValue && <CopyButton value={copyValue} label={label.toLowerCase()} />}
    </div>
  )
}

/** Hiển thị tài khoản ngân hàng nhận tiền hoàn của khách (+ mã VietQR khi chờ xưởng chuyển). */
function RefundBankCard({ order, refund, showQr }: { order: Order; refund: OrderRefund; showQr: boolean }) {
  if (!refund.bank) return null
  const qr = showQr ? refund.transferQr : null
  const content = showQr ? refund.transferContent : null

  return (
    <div className="rounded-lg border border-frame-border bg-paper-card/70 p-3 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Tài khoản nhận tiền hoàn của khách
      </p>
      <div className={cn('grid gap-4', qr && 'sm:grid-cols-[auto_1fr]')}>
        {qr && (
          <figure className="mx-auto w-44 text-center">
            <img
              src={qr}
              alt="Mã VietQR hoàn tiền cho khách"
              className="w-full rounded-md border bg-white p-1"
            />
            <figcaption className="mt-1 text-xs text-muted-foreground">
              Quét bằng app ngân hàng để hoàn tiền
            </figcaption>
          </figure>
        )}
        <dl className="min-w-0 space-y-2 text-sm">
          <CopyInfoRow label="Ngân hàng">{refund.bank.name}</CopyInfoRow>
          <CopyInfoRow label="Số tài khoản" copyValue={refund.bank.accountNumber}>
            <span className="font-mono">{refund.bank.accountNumber}</span>
          </CopyInfoRow>
          <CopyInfoRow label="Chủ tài khoản" copyValue={refund.bank.accountHolder}>
            {refund.bank.accountHolder}
          </CopyInfoRow>
          {showQr && (
            <CopyInfoRow label="Số tiền cần hoàn" copyValue={String(Number(order.totalAmount))}>
              <span className="font-semibold text-primary">{formatVnd(order.totalAmount)}</span>
            </CopyInfoRow>
          )}
          {content && (
            <CopyInfoRow label="Nội dung chuyển khoản gợi ý" copyValue={content}>
              <span className="font-mono">{content}</span>
            </CopyInfoRow>
          )}
        </dl>
      </div>
    </div>
  )
}

/** Bước 2 (Admin): Xem xét yêu cầu của khách và chuyển xưởng hoặc từ chối. */
function AdminReviewRequest({ order, refund }: { order: Order; refund: OrderRefund }) {
  const [note, setNote] = useState('')
  const forward = useForwardRefund(order.id, refund.id)
  const resolve = useResolveRefund(order.id, refund.id)
  const busy = forward.isPending || resolve.isPending

  async function handleForward(e: React.FormEvent) {
    e.preventDefault()
    try {
      await forward.mutateAsync(note.trim() || undefined)
      toast.success('Đã chấp nhận và chuyển yêu cầu hoàn tiền sang xưởng')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <form onSubmit={(e) => void handleForward(e)} className="space-y-3 border-t pt-3">
      <p>
        Kiểm tra lý do, tài khoản ngân hàng và ảnh minh chứng của khách. Nếu hợp lệ, chấp nhận và chuyển yêu cầu sang{' '}
        <strong>{order.workshop.name}</strong>
        {order.workshop.contactPhone && ` (${order.workshop.contactPhone})`} để xưởng hoàn trả{' '}
        <strong>{formatVnd(order.totalAmount)}</strong>.
      </p>
      {!refund.bank && <p role="alert">Thiếu tài khoản nhận tiền. Hãy từ chối và yêu cầu khách gửi lại thông tin.</p>}
      <FormField id="admin-forward-note" label="Ghi chú gửi xưởng (không bắt buộc)">
        <Textarea
          id="admin-forward-note"
          rows={2}
          maxLength={500}
          placeholder="Ví dụ: Yêu cầu xưởng kiểm tra hàng hoàn và chuyển khoản trong 24h"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !refund.bank}>
          <Send className="size-4" aria-hidden="true" />
          {forward.isPending ? 'Đang chuyển…' : 'Chấp nhận & chuyển xưởng hoàn tiền'}
        </Button>
        <ConfirmDialog
          trigger={
            <Button type="button" variant="outline" disabled={busy}>
              Từ chối
            </Button>
          }
          title="Từ chối yêu cầu hoàn tiền?"
          description="Khách sẽ thấy lý do bạn ghi. Đơn hàng tiếp tục xử lý như bình thường."
          reason={{ label: 'Lý do từ chối', required: true }}
          confirmLabel="Từ chối hoàn tiền"
          onConfirm={(reason) => resolve.mutateAsync({ reason }).then(() => toast.success('Đã từ chối hoàn tiền'))}
        />
      </div>
    </form>
  )
}

/** Bước 3 (Xưởng): Chuyển tiền cho khách và gửi thông tin giao dịch lên Ban quản lý duyệt. */
function WorkshopSubmitTransfer({ order, refund }: { order: Order; refund: OrderRefund }) {
  const submit = useSubmitWorkshopRefund(order.id, refund.id)
  const [files, setFiles] = useState<File[]>([])
  const [returned, setReturned] = useState(false)
  const needsReturn = order.status === OrderStatus.SHIPPING || order.status === OrderStatus.DELIVERED

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<WorkshopRefundSubmitInput>({
    resolver: zodResolver(workshopRefundSubmitSchema),
    defaultValues: { reference: '', note: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    if (!files.length) return
    try {
      await submit.mutateAsync({
        reference: values.reference,
        note: values.note || undefined,
        goodsReturned: needsReturn ? returned : undefined,
        files,
      })
      toast.success('Đã gửi thông tin giao dịch hoàn tiền lên Ban quản lý duyệt')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <form onSubmit={onSubmit} className="space-y-3 border-t pt-3" noValidate>
      <p>
        Vui lòng chuyển đủ <strong>{formatVnd(order.totalAmount)}</strong> tới tài khoản của khách ở trên, sau đó điền
        mã giao dịch và tải ảnh biên lai chuyển khoản để gửi lên Ban quản lý duyệt hoàn tất.
      </p>

      <FormField id="workshop-refund-reference" label="Mã giao dịch hoàn tiền" error={errors.reference?.message}>
        <Input
          id="workshop-refund-reference"
          maxLength={160}
          placeholder="Nhập mã giao dịch / số tham chiếu từ ngân hàng"
          {...register('reference')}
        />
      </FormField>

      <FormField
        id="workshop-refund-note"
        label="Ghi chú giao dịch (không bắt buộc)"
        error={errors.note?.message}
      >
        <Textarea
          id="workshop-refund-note"
          rows={2}
          maxLength={500}
          placeholder="Ví dụ: Đã chuyển khoản lúc 14:30 qua Vietcombank"
          {...register('note')}
        />
      </FormField>

      <div className="space-y-1.5">
        <p className="text-sm font-medium">Ảnh biên lai / minh chứng chuyển khoản (bắt buộc)</p>
        <ImagePicker
          files={files}
          onChange={setFiles}
          maxFiles={5}
          disabled={submit.isPending}
          fit="contain"
          hint="Tải tối đa 5 ảnh chụp màn hình giao dịch chuyển khoản để Ban quản lý đối chiếu nhanh"
        />
      </div>

      {needsReturn && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-primary"
            checked={returned}
            onChange={(e) => setReturned(e.target.checked)}
          />
          Xưởng đã nhận lại tranh từ khách
        </label>
      )}

      <Button type="submit" disabled={submit.isPending || !files.length || (needsReturn && !returned)}>
        <Send className="size-4" aria-hidden="true" />
        {submit.isPending ? 'Đang gửi…' : 'Gửi thông tin giao dịch lên Ban quản lý'}
      </Button>
    </form>
  )
}

/** Bước 4 (Admin): Đối chiếu giao dịch xưởng gửi lên và duyệt hoàn tất (hoặc yêu cầu gửi lại). */
function AdminFinalApprove({ order, refund }: { order: Order; refund: OrderRefund }) {
  const resolve = useResolveRefund(order.id, refund.id)
  const returnBack = useReturnRefundToWorkshop(order.id, refund.id)
  const needsReturn = order.status === OrderStatus.SHIPPING || order.status === OrderStatus.DELIVERED
  const [returned, setReturned] = useState(refund.goodsReturned)
  const busy = resolve.isPending || returnBack.isPending

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault()
    try {
      await resolve.mutateAsync({
        refundedAmount: order.totalAmount,
        reference: refund.reference ?? undefined,
        goodsReturned: needsReturn ? returned : undefined,
      })
      toast.success('Đã duyệt hoàn tất hoàn tiền')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <form onSubmit={(e) => void handleApprove(e)} className="space-y-3 border-t pt-3">
      <p>
        Đối chiếu mã giao dịch và ảnh biên lai xưởng gửi lên với tài khoản khách yêu cầu. Sau khi duyệt, đơn sẽ chuyển
        sang <strong>Đã hoàn tiền</strong>, huỷ đơn và cộng trả tồn kho cho xưởng.
      </p>

      {needsReturn && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-primary"
            checked={returned}
            onChange={(e) => setReturned(e.target.checked)}
          />
          Xác nhận xưởng đã nhận lại tranh
        </label>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || (needsReturn && !returned)}>
          <CheckCircle2 className="size-4" aria-hidden="true" />
          {resolve.isPending ? 'Đang duyệt…' : 'Duyệt & hoàn tất hoàn tiền'}
        </Button>
        <ConfirmDialog
          trigger={
            <Button type="button" variant="outline" disabled={busy}>
              Yêu cầu xưởng gửi lại
            </Button>
          }
          title="Trả lại xưởng kiểm tra?"
          description="Thông tin giao dịch hiện tại sẽ được gỡ để xưởng kiểm tra và gửi lại mã giao dịch / biên lai chính xác."
          reason={{ label: 'Lý do cần xưởng kiểm tra lại', required: true }}
          confirmLabel="Trả lại xưởng"
          destructive={false}
          onConfirm={(reason) =>
            returnBack.mutateAsync(reason).then(() => toast.success('Đã trả yêu cầu lại cho xưởng'))
          }
        />
      </div>
    </form>
  )
}

/**
 * Luồng hoàn tiền 4 bước:
 * 1. Khách gửi lý do + STK ngân hàng + ảnh minh chứng -> PENDING_ADMIN
 * 2. BQL chấp nhận & chuyển xưởng -> AWAITING_WORKSHOP (hoặc từ chối -> REJECTED)
 * 3. Xưởng chuyển tiền & gửi mã giao dịch (+ biên lai) -> WORKSHOP_SUBMITTED
 * 4. BQL duyệt hoàn tất -> REFUNDED (hoặc trả lại xưởng -> AWAITING_WORKSHOP)
 */
export function RefundPanel({ order, scope }: { order: Order; scope: OrderScope }) {
  const { refund } = order
  const active = isRefundActive(refund)
  const canRequest =
    scope !== 'workshop' &&
    order.paymentStatus === PaymentStatus.PAID &&
    order.status !== OrderStatus.CANCELLED &&
    !active

  if (!refund && !canRequest) return null

  return (
    <section aria-label="Hoàn tiền" className="space-y-4 rounded-lg border p-4 text-sm">
      {refund && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-semibold">{REFUND_TITLE[refund.status]}</p>
              <p className="text-xs text-muted-foreground">
                Yêu cầu lúc {formatDateTime(refund.requestedAt)}
              </p>
            </div>
            <StatusBadge status={refund.status} label={REFUND_STATUS_LABELS[refund.status]} />
          </div>

          <RefundStepper status={refund.status} />

          <div className="space-y-1.5">
            <p>
              <span className="text-muted-foreground">Lý do hoàn tiền: </span>
              {refund.reason}
            </p>
            {refund.forwardedAt && (
              <p className="text-xs text-muted-foreground">
                Ban quản lý chuyển xưởng lúc {formatDateTime(refund.forwardedAt)}
                {refund.adminNote ? ` — Ghi chú BQL: ${refund.adminNote}` : ''}
              </p>
            )}
            {refund.rejection && (
              <p className="text-destructive">Lý do từ chối: {refund.rejection}</p>
            )}
            {refund.amount && (
              <p className="font-medium text-cham">
                Số tiền đã hoàn: {formatVnd(refund.amount)}
                {refund.resolvedAt ? ` lúc ${formatDateTime(refund.resolvedAt)}` : ''}
              </p>
            )}
          </div>

          {/* Tài khoản ngân hàng nhận tiền của khách (hiện VietQR khi chờ xưởng chuyển khoản) */}
          <RefundBankCard
            order={order}
            refund={refund}
            showQr={
              refund.status === RefundStatus.AWAITING_WORKSHOP &&
              (scope === 'workshop' || scope === 'admin')
            }
          />

          {/* Ảnh minh chứng khách tải lên */}
          <RefundImageGallery
            orderId={order.id}
            refundId={refund.id}
            images={refund.evidenceImages}
            title="Ảnh minh chứng của khách"
          />

          {/* Thông tin giao dịch hoàn tiền do xưởng gửi lên */}
          {(refund.reference || refund.proofImages.length > 0) && (
            <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Thông tin giao dịch hoàn tiền từ xưởng
              </p>
              <dl className="space-y-2 text-sm">
                {refund.reference && (
                  <CopyInfoRow label="Mã giao dịch hoàn tiền" copyValue={refund.reference}>
                    <span className="font-mono break-all">{refund.reference}</span>
                  </CopyInfoRow>
                )}
                {refund.workshopSubmittedAt && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Thời gian xưởng gửi</dt>
                    <dd>{formatDateTime(refund.workshopSubmittedAt)}</dd>
                  </div>
                )}
                {refund.workshopNote && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Ghi chú của xưởng</dt>
                    <dd>{refund.workshopNote}</dd>
                  </div>
                )}
                {(order.status === OrderStatus.SHIPPING || order.status === OrderStatus.DELIVERED) && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Tình trạng trả tranh</dt>
                    <dd>{refund.goodsReturned ? 'Xưởng xác nhận đã nhận lại tranh' : 'Chưa xác nhận nhận lại tranh'}</dd>
                  </div>
                )}
              </dl>
              <RefundImageGallery
                orderId={order.id}
                refundId={refund.id}
                images={refund.proofImages}
                title="Ảnh biên lai chuyển khoản của xưởng"
              />
            </div>
          )}

          {/* Ghi chú tiến độ theo từng vai trò ở trạng thái chờ bên khác */}
          {scope === 'workshop' && refund.status === RefundStatus.PENDING_ADMIN && (
            <p className="flex items-center gap-2 rounded-md border bg-muted/40 p-3 text-muted-foreground">
              <Clock className="size-4 shrink-0" aria-hidden="true" />
              Ban quản lý đang xem xét yêu cầu của khách. Nếu được chấp nhận, hệ thống sẽ gửi thông tin tài khoản để
              xưởng thực hiện hoàn tiền.
            </p>
          )}

          {scope === 'workshop' && refund.status === RefundStatus.WORKSHOP_SUBMITTED && (
            <p className="flex items-center gap-2 rounded-md border border-hoe bg-hoe/15 p-3">
              <Clock className="size-4 shrink-0" aria-hidden="true" />
              Thông tin giao dịch hoàn tiền đã được gửi lên Ban quản lý. Vui lòng chờ Ban quản lý xác nhận hoàn tất.
            </p>
          )}

          {scope === 'admin' && refund.status === RefundStatus.AWAITING_WORKSHOP && (
            <AdminWaitingWorkshop order={order} refund={refund} />
          )}

          {/* Thao tác theo vai trò & trạng thái */}
          {scope === 'admin' && refund.status === RefundStatus.PENDING_ADMIN && (
            <AdminReviewRequest order={order} refund={refund} />
          )}
          {scope === 'workshop' && refund.status === RefundStatus.AWAITING_WORKSHOP && (
            <WorkshopSubmitTransfer order={order} refund={refund} />
          )}
          {scope === 'admin' && refund.status === RefundStatus.WORKSHOP_SUBMITTED && (
            <AdminFinalApprove order={order} refund={refund} />
          )}
        </>
      )}

      {canRequest && <RefundRequestDialog order={order} scope={scope} />}
    </section>
  )
}

function AdminWaitingWorkshop({ order, refund }: { order: Order; refund: OrderRefund }) {
  const resolve = useResolveRefund(order.id, refund.id)
  return (
    <div className="space-y-3 border-t pt-3">
      <p className="flex items-center gap-2 rounded-md border border-hoe bg-hoe/15 p-3">
        <Clock className="size-4 shrink-0" aria-hidden="true" />
        <span>
          Đang chờ <strong>{order.workshop.name}</strong>
          {order.workshop.contactPhone && ` (${order.workshop.contactPhone})`} hoàn trả{' '}
          <strong>{formatVnd(order.totalAmount)}</strong> và gửi thông tin giao dịch lên để duyệt hoàn tất.
        </span>
      </p>
      <ConfirmDialog
        trigger={
          <Button type="button" size="sm" variant="outline" disabled={resolve.isPending}>
            Huỷ / Từ chối yêu cầu hoàn tiền
          </Button>
        }
        title="Từ chối yêu cầu hoàn tiền?"
        description="Chỉ từ chối khi xưởng chưa chuyển tiền hoặc khách rút lại yêu cầu. Đơn sẽ tiếp tục xử lý bình thường."
        reason={{ label: 'Lý do từ chối', required: true }}
        confirmLabel="Từ chối hoàn tiền"
        onConfirm={(reason) => resolve.mutateAsync({ reason }).then(() => toast.success('Đã từ chối hoàn tiền'))}
      />
    </div>
  )
}
