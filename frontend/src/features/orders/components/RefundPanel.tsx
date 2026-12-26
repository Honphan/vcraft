import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { formatDateTime, formatVnd } from '@/lib/format'
import type { Order } from '@/types/api'
import { OrderStatus, PaymentStatus } from '@/types/enums'
import type { OrderScope } from '../api'
import { useRequestRefund, useResolveRefund } from '../hooks'

type Refund = NonNullable<Order['refund']>

const REFUND_TITLE: Record<Refund['status'], string> = {
  PENDING: 'Đang chờ hoàn tiền, các thao tác khác tạm dừng',
  REJECTED: 'Yêu cầu hoàn tiền đã bị từ chối',
  REFUNDED: 'Đơn đã được hoàn tiền',
}

function ResolveRefund({ order, refund }: { order: Order; refund: Refund }) {
  const resolve = useResolveRefund(order.id, refund.id)
  const [reference, setReference] = useState('')
  const [returned, setReturned] = useState(false)
  // Hàng đã rời xưởng thì phải nhận lại rồi mới cộng trả tồn kho
  const needsReturn = order.status === OrderStatus.SHIPPING || order.status === OrderStatus.DELIVERED

  return (
    <form
      className="space-y-3 border-t pt-3"
      onSubmit={(e) => {
        e.preventDefault()
        resolve
          .mutateAsync({
            refundedAmount: order.totalAmount,
            reference: reference.trim(),
            goodsReturned: needsReturn ? returned : undefined,
          })
          .then(
            () => toast.success('Đã ghi nhận hoàn tiền'),
            (err) => toast.error(getErrorMessage(err)),
          )
      }}
    >
      <p>
        Tiền của đơn này do xưởng giữ. Yêu cầu {order.workshop.name}
        {order.workshop.contactPhone && ` (${order.workshop.contactPhone})`} chuyển trả {order.receiverName} (
        {order.receiverPhone}) đủ <strong>{formatVnd(order.totalAmount)}</strong> trước, rồi ghi lại mã giao dịch xưởng
        báo. Đơn sẽ bị huỷ và tranh được cộng trả tồn kho.
      </p>
      <FormField id="refund-reference" label="Mã giao dịch hoàn tiền">
        <Input
          id="refund-reference"
          maxLength={160}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
      </FormField>
      {needsReturn && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-primary"
            checked={returned}
            onChange={(e) => setReturned(e.target.checked)}
          />
          Xưởng đã nhận lại tranh
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={resolve.isPending || !reference.trim() || (needsReturn && !returned)}>
          Đã hoàn tiền
        </Button>
        <ConfirmDialog
          trigger={
            <Button type="button" variant="outline" disabled={resolve.isPending}>
              Từ chối
            </Button>
          }
          title="Từ chối hoàn tiền?"
          description="Khách sẽ thấy lý do bạn ghi. Đơn tiếp tục như bình thường."
          reason={{ label: 'Lý do từ chối', required: true }}
          confirmLabel="Từ chối hoàn tiền"
          onConfirm={(reason) => resolve.mutateAsync({ reason }).then(() => toast.success('Đã từ chối hoàn tiền'))}
        />
      </div>
    </form>
  )
}

/** Tình trạng hoàn tiền; khách và ban quản lý gửi yêu cầu, chỉ ban quản lý xử lý. */
export function RefundPanel({ order, scope }: { order: Order; scope: OrderScope }) {
  const request = useRequestRefund(order.id)
  const { refund } = order
  const canRequest =
    scope !== 'workshop' &&
    order.paymentStatus === PaymentStatus.PAID &&
    order.status !== OrderStatus.CANCELLED &&
    refund?.status !== 'PENDING'
  if (!refund && !canRequest) return null

  return (
    <section aria-label="Hoàn tiền" className="space-y-3 rounded-lg border p-4 text-sm">
      {refund && (
        <div className="space-y-1">
          <p className="font-medium">{REFUND_TITLE[refund.status]}</p>
          <p className="text-muted-foreground">
            Yêu cầu lúc {formatDateTime(refund.requestedAt)}: {refund.reason}
          </p>
          {refund.rejection && <p>Lý do từ chối: {refund.rejection}</p>}
          {refund.amount && <p>Số tiền đã hoàn: {formatVnd(refund.amount)}</p>}
        </div>
      )}
      {scope === 'workshop' && refund?.status === 'PENDING' && (
        <p>
          Nếu ban quản lý đồng ý, xưởng chuyển trả {order.receiverName} ({order.receiverPhone}) đủ{' '}
          <strong>{formatVnd(order.totalAmount)}</strong> rồi báo mã giao dịch cho ban quản lý.
        </p>
      )}
      {scope === 'admin' && refund?.status === 'PENDING' && <ResolveRefund order={order} refund={refund} />}
      {canRequest && (
        <ConfirmDialog
          trigger={
            <Button type="button" variant="outline">
              Yêu cầu hoàn tiền
            </Button>
          }
          title="Yêu cầu hoàn tiền?"
          description={`Ban quản lý sẽ xem xét. Nếu đồng ý, xưởng chuyển trả bạn ${formatVnd(order.totalAmount)}. Trong lúc chờ, đơn tạm dừng xử lý.`}
          reason={{ label: 'Lý do', required: true }}
          confirmLabel="Gửi yêu cầu"
          destructive={false}
          onConfirm={(reason) => request.mutateAsync(reason).then(() => toast.success('Đã gửi yêu cầu hoàn tiền'))}
        />
      )}
    </section>
  )
}
