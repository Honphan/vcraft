import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd } from '@/lib/format'
import type { Order } from '@/types/api'
import { OrderStatus, PaymentMethod, PaymentStatus } from '@/types/enums'
import type { OrderAction, OrderScope } from '../api'
import { useAdvanceOrder, useCancelOrder, useConfirmPayment } from '../hooks'

const NEXT_STEP: Partial<Record<OrderStatus, { action: OrderAction; label: string; done: string }>> = {
  PENDING: { action: 'confirm', label: 'Xác nhận đơn', done: 'Đã xác nhận đơn' },
  CONFIRMED: { action: 'process', label: 'Bắt đầu chuẩn bị', done: 'Đơn đang được chuẩn bị' },
  PROCESSING: { action: 'ship', label: 'Giao cho vận chuyển', done: 'Đơn đang được giao' },
  SHIPPING: { action: 'deliver', label: 'Đã giao tới khách', done: 'Đã ghi nhận giao hàng' },
}

const CANCELLABLE: Record<OrderScope, OrderStatus[]> = {
  mine: [OrderStatus.PENDING],
  workshop: [OrderStatus.PENDING, OrderStatus.CONFIRMED],
  admin: [OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.SHIPPING],
}

/** Nút thao tác theo vai trò; chỉ hiện việc mà trạng thái hiện tại cho phép. */
export function OrderActions({ order, scope }: { order: Order; scope: OrderScope }) {
  const [asking, setAsking] = useState<'cancel' | 'payment' | null>(null)
  const [reason, setReason] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)
  const advance = useAdvanceOrder(order.id)
  const cancel = useCancelOrder(scope, order.id)
  const pay = useConfirmPayment(order.id)
  const busy = advance.isPending || cancel.isPending || pay.isPending

  // Đang chờ hoàn tiền thì backend tạm dừng mọi thao tác trên đơn
  if (order.refund?.status === 'PENDING') return null

  const isShop = scope === 'workshop'
  const mustExplain = scope === 'admin'
  const isBank = order.paymentMethod === PaymentMethod.BANK_TRANSFER
  const unpaid = order.paymentStatus === PaymentStatus.UNPAID
  const waitingMoney = isBank && unpaid && order.status === OrderStatus.CONFIRMED
  const next = isShop && !waitingMoney ? NEXT_STEP[order.status] : undefined
  const canPay = isShop && unpaid && (isBank ? waitingMoney : order.status === OrderStatus.DELIVERED)
  const canCancel = unpaid && CANCELLABLE[scope].includes(order.status)
  if (!next && !canPay && !canCancel) return null

  async function run(work: () => Promise<unknown>, message: string) {
    setError(null)
    try {
      await work()
      setAsking(null)
      toast.success(message)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <section aria-label="Thao tác với đơn" className="space-y-3 rounded-lg border p-4">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {asking === null && (
        <div className="flex flex-wrap gap-2">
          {next && (
            <Button disabled={busy} onClick={() => run(() => advance.mutateAsync(next.action), next.done)}>
              {next.label}
            </Button>
          )}
          {canPay && (
            <Button disabled={busy} onClick={() => setAsking('payment')}>
              Ghi nhận thanh toán
            </Button>
          )}
          {canCancel && (
            <Button variant="outline" disabled={busy} onClick={() => setAsking('cancel')}>
              Huỷ đơn
            </Button>
          )}
        </div>
      )}

      {asking === 'payment' && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              () =>
                pay.mutateAsync({
                  receivedAmount: order.totalAmount,
                  reference: isBank ? reference.trim() : undefined,
                }),
              'Đã ghi nhận thanh toán',
            )
          }}
        >
          <p className="text-sm">
            Xác nhận xưởng đã nhận đủ <strong>{formatVnd(order.totalAmount)}</strong>? Không sửa lại được sau khi
            ghi nhận.
          </p>
          {isBank && (
            <FormField id="payment-reference" label="Mã giao dịch ngân hàng">
              <Input
                id="payment-reference"
                required
                maxLength={160}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </FormField>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || (isBank && !reference.trim())}>
              Đã nhận đủ tiền
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAsking(null)}>
              Để sau
            </Button>
          </div>
        </form>
      )}

      {asking === 'cancel' && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            void run(
              () => cancel.mutateAsync({ expectedStatus: order.status, reason: reason.trim() || undefined }),
              'Đã huỷ đơn',
            )
          }}
        >
          <FormField id="cancel-reason" label={mustExplain ? 'Lý do huỷ' : 'Lý do huỷ (không bắt buộc)'}>
            <Input
              id="cancel-reason"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
          <div className="flex gap-2">
            <Button type="submit" variant="destructive" disabled={busy || (mustExplain && !reason.trim())}>
              Xác nhận huỷ
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAsking(null)}>
              Giữ đơn
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
