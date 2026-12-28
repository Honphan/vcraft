import { api } from '@/lib/api-client'
import type { CartItem } from '@/stores/cart.store'
import type { Order, Paginated, PaginationParams } from '@/types/api'
import { RefundStatus, type OrderStatus } from '@/types/enums'
import type { CheckoutInput, RefundRequestInput } from './schemas'

/** `mine`: đơn của khách mua, `workshop`: đơn gửi tới xưởng, `admin`: mọi đơn cho ban quản lý. */
export type OrderScope = 'mine' | 'workshop' | 'admin'
/**
 * `refunds`: các đơn đang xử lý hoàn tiền cho ban quản lý.
 * `workshopRefunds`: các đơn được BQL chuyển yêu cầu hoàn tiền sang xưởng.
 */
export type OrderListScope = OrderScope | 'refunds' | 'workshopRefunds'
export type OrderListParams = Pick<PaginationParams, 'page' | 'limit'> & {
  status?: OrderStatus
  refundStatus?: RefundStatus
}
export type OrderAction = 'confirm' | 'process' | 'ship' | 'deliver'

export function isRefundActive(refund: Order['refund'] | null | undefined): boolean {
  return Boolean(
    refund &&
      refund.status !== RefundStatus.REFUNDED &&
      refund.status !== RefundStatus.REJECTED,
  )
}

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
  workshopRefunds: '/artisan/orders/refunds',
}

export type RefundRequestPayload = RefundRequestInput & { files: File[] }

export interface WorkshopRefundSubmitPayload {
  reference: string
  note?: string
  goodsReturned?: boolean
  files: File[]
}

export type RefundDecision =
  | { refundedAmount: string; reference?: string; goodsReturned?: boolean }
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
  requestRefund: (id: string, payload: RefundRequestPayload) => {
    const form = new FormData()
    form.append('reason', payload.reason)
    form.append('bankBin', payload.bankBin)
    form.append('bankAccountNumber', payload.bankAccountNumber)
    form.append('bankAccountHolder', payload.bankAccountHolder)
    for (const file of payload.files) form.append('images', file)
    return api.post<Order>(`/orders/${id}/refunds`, form).then((r) => r.data)
  },
  forwardRefund: (id: string, refundId: string, note?: string) =>
    api
      .post<Order>(`/admin/orders/${id}/refunds/${refundId}/forward`, note ? { note } : {})
      .then((r) => r.data),
  submitWorkshopRefund: (id: string, refundId: string, payload: WorkshopRefundSubmitPayload) => {
    const form = new FormData()
    form.append('reference', payload.reference)
    if (payload.note) form.append('note', payload.note)
    if (payload.goodsReturned !== undefined) form.append('goodsReturned', String(payload.goodsReturned))
    for (const file of payload.files) form.append('images', file)
    return api
      .post<Order>(`/artisan/orders/${id}/refunds/${refundId}/submit`, form)
      .then((r) => r.data)
  },
  returnRefundToWorkshop: (id: string, refundId: string, reason: string) =>
    api
      .post<Order>(`/admin/orders/${id}/refunds/${refundId}/return-to-workshop`, { reason })
      .then((r) => r.data),
  /** Có `reason` là từ chối, ngược lại là duyệt hoàn tất hoàn tiền */
  resolveRefund: (id: string, refundId: string, body: RefundDecision) =>
    api
      .post<Order>(`/admin/orders/${id}/refunds/${refundId}/${'reason' in body ? 'reject' : 'confirm'}`, body)
      .then((r) => r.data),
  /** Ảnh minh chứng / biên lai riêng tư, tải kèm access token rồi hiển thị bằng object URL */
  refundImageUrl: (orderId: string, refundId: string, imageId: string) =>
    api
      .get<Blob>(`/orders/${orderId}/refunds/${refundId}/images/${imageId}`, { responseType: 'blob' })
      .then((r) => URL.createObjectURL(r.data)),
}
