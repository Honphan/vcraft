import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { artworkKeys } from '@/features/artworks/hooks'
import type { CartItem } from '@/stores/cart.store'
import { RefundStatus, type OrderStatus } from '@/types/enums'
import {
  ordersApi,
  type OrderAction,
  type OrderListParams,
  type OrderListScope,
  type OrderScope,
  type RefundDecision,
  type RefundRequestPayload,
  type WorkshopRefundSubmitPayload,
} from './api'

const POLL_MS = 60_000

export const orderKeys = {
  all: ['orders'] as const,
  preview: (items: CartItem[]) => ['orders', 'preview', items] as const,
  list: (scope: OrderListScope, params: object) => ['orders', 'list', scope, params] as const,
  count: (status: OrderStatus) => ['orders', 'count', status] as const,
  workshopRefundCount: ['orders', 'workshop-refund-count'] as const,
  detail: (id: string) => ['orders', 'detail', id] as const,
  refundImage: (orderId: string, refundId: string, imageId: string) =>
    ['orders', 'refund-image', orderId, refundId, imageId] as const,
}

export const useOrders = (scope: OrderListScope, params: OrderListParams) =>
  useQuery({
    queryKey: orderKeys.list(scope, params),
    queryFn: () => ordersApi.list(scope, params),
    refetchOnWindowFocus: 'always',
    // Đơn quá hạn tự huỷ hoặc BQL chuyển hoàn tiền, nên danh sách của xưởng tự cập nhật
    refetchInterval: scope === 'workshop' || scope === 'workshopRefunds' ? POLL_MS : false,
  })

/** Số đơn của xưởng ở một trạng thái, tự cập nhật mỗi phút. */
export const useWorkshopOrderCount = (status: OrderStatus) =>
  useQuery({
    queryKey: orderKeys.count(status),
    queryFn: () => ordersApi.list('workshop', { limit: 1, status }).then((data) => data.meta.total),
    refetchOnWindowFocus: 'always',
    // Chưa có hồ sơ xưởng thì API trả 404, không cần hỏi lại mỗi phút
    refetchInterval: (query) => (query.state.status === 'error' ? false : POLL_MS),
  })

/** Số yêu cầu hoàn tiền BQL đã chuyển xuống xưởng và đang chờ xưởng thực hiện. */
export const useWorkshopRefundCount = () =>
  useQuery({
    queryKey: orderKeys.workshopRefundCount,
    queryFn: () =>
      ordersApi
        .list('workshopRefunds', { limit: 1, refundStatus: RefundStatus.AWAITING_WORKSHOP })
        .then((data) => data.meta.total),
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => (query.state.status === 'error' ? false : POLL_MS),
  })

export const useOrder = (id: string) =>
  useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: () => ordersApi.byId(id),
    enabled: Boolean(id),
    refetchOnWindowFocus: 'always',
    // Khách vừa chuyển khoản để mở trang chờ xưởng xác nhận
    refetchInterval: (query) => (query.state.data?.bankTransfer ? POLL_MS : false),
  })

/** Tải ảnh minh chứng/biên lai hoàn tiền riêng tư, tự thu hồi object URL khi unmount. */
export function useRefundImage(orderId: string, refundId: string, imageId: string) {
  const query = useQuery({
    queryKey: orderKeys.refundImage(orderId, refundId, imageId),
    queryFn: () => ordersApi.refundImageUrl(orderId, refundId, imageId),
    enabled: Boolean(orderId && refundId && imageId),
    staleTime: Infinity,
    gcTime: 0,
  })
  useEffect(() => {
    const url = query.data
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [query.data])
  return query
}

/** Giá, phí vận chuyển và tồn kho do backend tính; giỏ hàng không tự cộng. */
export const useOrderPreview = (items: CartItem[], enabled: boolean) =>
  useQuery({
    queryKey: orderKeys.preview(items),
    queryFn: () => ordersApi.preview(items),
    enabled: enabled && items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 0,
  })

function useOrderMutation<T>(mutationFn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    // Luôn tải lại: nếu 409 thì bên kia vừa đổi trạng thái. Huỷ đơn cũng trả lại tồn kho.
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: orderKeys.all }),
        qc.invalidateQueries({ queryKey: artworkKeys.all }),
      ]),
  })
}

export const useCancelOrder = (scope: OrderScope, id: string) =>
  useOrderMutation((input: { expectedStatus: OrderStatus; reason?: string }) =>
    ordersApi.cancel(scope, id, input.expectedStatus, input.reason),
  )

export const useAdvanceOrder = (id: string) =>
  useOrderMutation((action: OrderAction) => ordersApi.advance(id, action))

export const useConfirmPayment = (id: string) =>
  useOrderMutation((input: { receivedAmount: string; reference?: string }) =>
    ordersApi.confirmPayment(id, input),
  )

export const useAssignOrderItemBatch = (orderId: string) =>
  useOrderMutation((input: { itemId: string; batchId: string | null }) =>
    ordersApi.assignItemBatch(orderId, input.itemId, input.batchId),
  )

export const useRequestRefund = (id: string) =>
  useOrderMutation((payload: RefundRequestPayload) => ordersApi.requestRefund(id, payload))

export const useForwardRefund = (id: string, refundId: string) =>
  useOrderMutation((note?: string) => ordersApi.forwardRefund(id, refundId, note))

export const useSubmitWorkshopRefund = (id: string, refundId: string) =>
  useOrderMutation((payload: WorkshopRefundSubmitPayload) =>
    ordersApi.submitWorkshopRefund(id, refundId, payload),
  )

export const useReturnRefundToWorkshop = (id: string, refundId: string) =>
  useOrderMutation((reason: string) => ordersApi.returnRefundToWorkshop(id, refundId, reason))

export const useResolveRefund = (id: string, refundId: string) =>
  useOrderMutation((body: RefundDecision) => ordersApi.resolveRefund(id, refundId, body))
