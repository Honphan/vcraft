import { api } from '@/lib/api-client'
import type { CartItem } from '@/stores/cart.store'
import type { Order, Paginated, PaginationParams } from '@/types/api'
import type { OrderStatus } from '@/types/enums'
import type { CheckoutInput } from './schemas'

/** `mine`: đơn của khách mua, `workshop`: đơn gửi tới xưởng, `admin`: mọi đơn cho ban quản lý. */
export type OrderScope = 'mine' | 'workshop' | 'admin'
/** `refunds`: các đơn đang chờ ban quản lý xử lý hoàn tiền. */
export type OrderListScope = OrderScope | 'refunds'
export type OrderListParams = Pick<PaginationParams, 'page' | 'limit'> & { status?: OrderStatus }
export type OrderAction = 'confirm' | 'process' | 'ship' | 'deliver'

export interface CheckoutGroup {
  workshopId: string
  workshopName: string
  /** Xưởng đã khai tài khoản nhận tiền */
  acceptsBankTransfer: boolean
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

const PREFIX: Record<OrderScope, string> = {
  mine: '/orders',
  workshop: '/artisan/orders',
  admin: '/admin/orders',
}
const LIST_PATH: Record<OrderListScope, string> = {
  mine: '/orders/mine',
  workshop: '/artisan/orders',
  admin: '/admin/orders',
  refunds: '/admin/orders/refunds',
}

export type RefundDecision =
  | { refundedAmount: string; reference: string; goodsReturned?: boolean }
  | { reason: string }

export const ordersApi = {
  preview: (items: CartItem[]) => api.post<OrderPreview>('/orders/preview', { items }).then((r) => r.data),
  create: (body: CheckoutInput & { items: CartItem[] }, idempotencyKey: string) =>
    api
      .post<Order>('/orders', body, { headers: { 'Idempotency-Key': idempotencyKey } })
      .then((r) => r.data),
  list: (scope: OrderListScope, params: OrderListParams) =>
    api.get<Paginated<Order>>(LIST_PATH[scope], { params }).then((r) => r.data),
  byId: (id: string) => api.get<Order>(`/orders/${id}`).then((r) => r.data),
  cancel: (scope: OrderScope, id: string, expectedStatus: OrderStatus, reason?: string) =>
    api.post<Order>(`${PREFIX[scope]}/${id}/cancel`, { expectedStatus, reason }).then((r) => r.data),
  advance: (id: string, action: OrderAction) =>
    api.post<Order>(`/artisan/orders/${id}/${action}`).then((r) => r.data),
  confirmPayment: (id: string, body: { receivedAmount: string; reference?: string }) =>
    api.post<Order>(`/artisan/orders/${id}/payment`, body).then((r) => r.data),
  assignItemBatch: (orderId: string, itemId: string, batchId: string | null) =>
    api.patch<Order>(`/artisan/orders/${orderId}/items/${itemId}/batch`, { batchId }).then((r) => r.data),
  requestRefund: (id: string, reason: string) =>
    api.post<Order>(`/orders/${id}/refunds`, { reason }).then((r) => r.data),
  /** Có `reason` là từ chối, ngược lại là đã hoàn tiền */
  resolveRefund: (id: string, refundId: string, body: RefundDecision) =>
    api
      .post<Order>(`/admin/orders/${id}/refunds/${refundId}/${'reason' in body ? 'reject' : 'confirm'}`, body)
      .then((r) => r.data),
}
