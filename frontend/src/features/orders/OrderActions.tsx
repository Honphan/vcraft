import { useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd } from '@/lib/format'
import type { Order, Command } from './api'
import { useOrderScope, useUpdateOrder } from './hooks'
import { availableActions, labels, normalizeAmount, type Action } from './policy'

export function OrderActions({ order }: { order: Order }) {
  const { artisan } = useOrderScope()
  const update = useUpdateOrder(order.id)
  const [action, setAction] = useState<Action | null>(null)
  const [error, setError] = useState('')
  const actions = availableActions(order, artisan)
  const bank = order.paymentMethod === 'BANK_TRANSFER'
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!action || update.isPending) return
    if (!availableActions(order, artisan).includes(action))
      return setError('Thao tác không còn hợp lệ. Hãy tải lại đơn hàng.')
    const form = new FormData(e.currentTarget)
    const field = (key: string) => String(form.get(key) ?? '').trim()
    let command: Command
    if (action === 'payment') {
      const receivedAmount = normalizeAmount(field('amount'))
      if (receivedAmount !== order.totalAmount)
        return setError('Số tiền thực nhận phải bằng tổng tiền gồm phí giao hàng.')
      const reference = field('reference')
      if (bank && !reference) return setError('Vui lòng nhập mã giao dịch.')
      command = { action, body: { receivedAmount, ...(reference && { reference }) } }
    } else if (action === 'cancel') {
      command = { action, body: { expectedStatus: order.status, reason: field('reason') || undefined } }
    } else command = { action }
    setError('')
    update.mutate(command, { onSuccess: () => setAction(null), onError: (err) => setError(getErrorMessage(err)) })
  }
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Button
          key={a}
          variant={a === 'cancel' ? 'destructive' : 'default'}
          disabled={update.isPending}
          onClick={() => {
            setError('')
            setAction(a)
          }}
        >
          {labels[a]}
        </Button>
      ))}
      <Dialog
        open={!!action}
        onOpenChange={(open) => {
          if (!open && !update.isPending) setAction(null)
        }}
      >
        {action && (
          <DialogContent showCloseButton={!update.isPending}>
            <DialogHeader>
              <DialogTitle>{labels[action]}</DialogTitle>
              <DialogDescription>
                Đơn {order.orderCode} · {formatVnd(order.totalAmount)}.{' '}
                {action === 'cancel'
                  ? 'Sau khi hủy, tranh sẽ được hoàn kho và đơn không thể khôi phục.'
                  : action === 'payment'
                    ? 'Chỉ xác nhận khi xưởng đã nhận đủ tiền.'
                    : 'Bạn có muốn cập nhật trạng thái đơn hàng?'}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="grid gap-4">
              {action === 'cancel' && (
                <label>
                  Lý do hủy (không bắt buộc)
                  <Textarea name="reason" maxLength={500} />
                </label>
              )}
              {action === 'payment' && (
                <>
                  <label>
                    Số tiền thực nhận (đồng)
                    <Input required name="amount" inputMode="decimal" placeholder="Nhập số tiền, ví dụ 250000" />
                  </label>
                  {bank && (
                    <label>
                      Mã giao dịch chuyển khoản
                      <Input required name="reference" maxLength={160} />
                    </label>
                  )}
                </>
              )}
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={update.isPending}
                  onClick={() => setAction(null)}
                >
                  Quay lại
                </Button>
                <Button
                  type="submit"
                  disabled={update.isPending}
                  variant={action === 'cancel' ? 'destructive' : 'default'}
                >
                  {update.isPending ? 'Đang cập nhật…' : 'Đồng ý'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
