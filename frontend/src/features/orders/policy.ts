import type { Command, Order } from './api'

export type Action = Command['action']
export const labels: Record<Action, string> = {
  confirm: 'Xác nhận đơn',
  process: 'Bắt đầu chuẩn bị',
  ship: 'Bắt đầu giao hàng',
  deliver: 'Xác nhận đã giao',
  payment: 'Xác nhận thanh toán',
  cancel: 'Hủy đơn',
}
export function availableActions(order: Order, artisan: boolean): Action[] {
  const { status, paymentMethod, paymentStatus, expiresAt } = order
  if (paymentStatus === 'REFUNDED' || status === 'CANCELLED') return []
  const unpaid = paymentStatus === 'UNPAID'
  const bank = paymentMethod === 'BANK_TRANSFER'
  const actions: Action[] = []
  if (artisan) {
    switch (status) {
      case 'PENDING':
        if (!unpaid || !expiresAt || Date.parse(expiresAt) > Date.now()) actions.push('confirm')
        break
      case 'CONFIRMED':
        actions.push(bank && unpaid ? 'payment' : 'process')
        break
      case 'PROCESSING':
        actions.push('ship')
        break
      case 'SHIPPING':
        actions.push('deliver')
        break
      case 'DELIVERED':
        if (!bank && unpaid) actions.push('payment')
        break
    }
  }
  if (unpaid && (status === 'PENDING' || (artisan && status === 'CONFIRMED'))) actions.push('cancel')
  return actions
}

export function normalizeAmount(value: string) {
  const match = /^(0|[1-9]\d{0,11})(?:[.,](\d{1,2}))?$/.exec(value.trim())
  return match ? match[1] + '.' + (match[2] ?? '').padEnd(2, '0') : null
}
