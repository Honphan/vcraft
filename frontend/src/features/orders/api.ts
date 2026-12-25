import { api } from '@/lib/api-client'
import type { CartItem } from '@/stores/cart.store'
import type { Order, Paginated, PaginationParams } from '@/types/api'
import type { OrderStatus } from '@/types/enums'
import type { CheckoutInput } from './schemas'

/** `mine`: đơn của khách mua, `workshop`: đơn gửi tới xưởng của nghệ nhân. */
export type OrderScope = 'mine' | 'workshop'
export type OrderListParams = Pick<PaginationParams, 'page' | 'limit'> & { status?: OrderStatus }
export type OrderAction = 'confirm' | 'process' | 'ship' | 'deliver'

export interface CheckoutGroup {
  workshopId: string
  workshopName: string
  items: CartItem[]
  subtotal: string
  shippingFee: string
  totalAmount: string
}

export interface OrderPreview {
  /** Mỗi nhóm thành một đơn */
  checkoutGroups: CheckoutGroup[]
  /** Tranh chưa mở bán lẻ, chỉ nhận đặt sỉ */
  rfqItems: CartItem[]
  /** Đã ẩn hoặc không đủ tồn kho */
  unavailable: CartItem[]
}

const prefix = (scope: OrderScope) => (scope === 'mine' ? '/orders' : '/artisan/orders')

export const ordersApi = {
  preview: (items: CartItem[]) => api.post<OrderPreview>('/orders/preview', { items }).then((r) => r.data),
  create: (body: CheckoutInput & { items: CartItem[] }, idempotencyKey: string) =>
    api
      .post<Order>('/orders', body, { headers: { 'Idempotency-Key': idempotencyKey } })
      .then((r) => r.data),
  list: (scope: OrderScope, params: OrderListParams) =>
    api
      .get<Paginated<Order>>(scope === 'mine' ? '/orders/mine' : '/artisan/orders', { params })
      .then((r) => r.data),
  byId: (id: string) => api.get<Order>(`/orders/${id}`).then((r) => r.data),
  cancel: (scope: OrderScope, id: string, expectedStatus: OrderStatus, reason?: string) =>
    api.post<Order>(`${prefix(scope)}/${id}/cancel`, { expectedStatus, reason }).then((r) => r.data),
  advance: (id: string, action: OrderAction) =>
    api.post<Order>(`/artisan/orders/${id}/${action}`).then((r) => r.data),
  confirmPayment: (id: string, body: { receivedAmount: string; reference?: string }) =>
    api.post<Order>(`/artisan/orders/${id}/payment`, body).then((r) => r.data),
}
