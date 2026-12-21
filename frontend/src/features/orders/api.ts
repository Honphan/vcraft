import { api } from '@/lib/api-client'
import type { Paginated } from '@/types/api'
import type { CartItem } from '@/stores/cart.store'

export interface CheckoutInput {
  receiverName: string
  receiverPhone: string
  deliveryAddress: string
  note?: string
  paymentMethod: Order['paymentMethod']
  items: CartItem[]
}

export const statuses = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang chuẩn bị',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
}
export const payments = { UNPAID: 'Chưa thanh toán', PAID: 'Đã thanh toán', REFUNDED: 'Đã hoàn tiền' }
export type Status = keyof typeof statuses
export interface Order {
  id: string
  orderCode: string
  status: Status
  paymentMethod: 'COD' | 'BANK_TRANSFER'
  paymentStatus: keyof typeof payments
  receiverName: string
  receiverPhone: string
  deliveryAddress: string
  note: string | null
  shippingFee: string
  totalAmount: string
  createdAt: string
  expiresAt: string | null
  paidAt: string | null
  cancelledAt: string | null
  confirmedAt: string | null
  cancelReason: string | null
  items: { id: string; artworkId: string; quantity: number; unitPrice: string; lineTotal: string }[]
}

export type Command =
  | { action: 'confirm' | 'process' | 'ship' | 'deliver'; body?: never }
  | { action: 'cancel'; body: { expectedStatus: Status; reason?: string } }
  | { action: 'payment'; body: { receivedAmount: string; reference?: string } }

export const ordersApi = {
  create: (body: CheckoutInput, key: string) =>
    api.post<Order>('/orders', body, { headers: { 'Idempotency-Key': key }, timeout: 30000 }).then((r) => r.data),
  list: (artisan: boolean, page: number, status?: Status) =>
    api
      .get<Paginated<Order>>(artisan ? '/artisan/orders' : '/orders/mine', { params: { page, limit: 12, status } })
      .then((r) => r.data),
  detail: (id: string) => api.get<Order>('/orders/' + encodeURIComponent(id)).then((r) => r.data),
  update: (artisan: boolean, id: string, { action, body }: Command) =>
    api
      .post<Order>((artisan ? '/artisan/orders/' : '/orders/') + encodeURIComponent(id) + '/' + action, body)
      .then((r) => r.data),
}
