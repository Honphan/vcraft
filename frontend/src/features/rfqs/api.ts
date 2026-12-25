import { api } from '@/lib/api-client'
import type { Bid, OrderAllocation, Paginated, PaginationParams, Rfq } from '@/types/api'
import type { AllocationStatus, RfqStatus } from '@/types/enums'
import type { RfqInput, RfqUpdateInput } from './schemas'

export type RfqListParams = PaginationParams & { status?: RfqStatus }

export interface RfqAllocationItem extends OrderAllocation {
  bid?: Pick<Bid, 'id' | 'unitPrice' | 'leadDays' | 'offeredQuantity' | 'status' | 'workshop'>
}

export interface AcceptedBidItem {
  id: string
  workshopId: string
  offeredQuantity: number
  allocation: OrderAllocation | null
}

export interface AcceptedBidsResponse {
  id: string
  version: number
  status: RfqStatus
  quantity: number
  bids: AcceptedBidItem[]
}

export interface BidAllocationInput {
  bidId: string
  allocatedQuantity: number
}

export interface WorkshopAllocationInput {
  workshopId: string
  allocatedQuantity: number
}

export type ArtisanAllocationTargetStatus =
  | typeof AllocationStatus.IN_PRODUCTION
  | typeof AllocationStatus.COMPLETED

export const rfqsApi = {
  // Buyer (chủ yêu cầu báo giá)
  create: (body: RfqInput) => api.post<Rfq>('/rfqs', body).then((r) => r.data),
  /** Tạo tất cả hoặc không tạo gì */
  createMany: (items: RfqInput[]) => api.post<Rfq[]>('/rfqs/bulk', { items }).then((r) => r.data),
  update: (id: string, version: number, body: RfqUpdateInput) =>
    api.patch<Rfq>(`/rfqs/${id}`, { ...body, version }).then((r) => r.data),
  /** Ảnh riêng tư nên phải tải kèm access token rồi hiển thị bằng object URL */
  referenceImageUrl: (id: string) =>
    api
      .get<Blob>(`/rfqs/${id}/reference-image`, { responseType: 'blob' })
      .then((r) => URL.createObjectURL(r.data)),
  saveReferenceImage: (id: string, file: File, replace: boolean) => {
    const form = new FormData()
    form.append('image', file)
    return api.request({ method: replace ? 'put' : 'post', url: `/rfqs/${id}/reference-image`, data: form })
  },
  removeReferenceImage: (id: string) => api.delete(`/rfqs/${id}/reference-image`),
  mine: (params: RfqListParams) => api.get<Paginated<Rfq>>('/rfqs/mine', { params }).then((r) => r.data),
  byId: (id: string) => api.get<Rfq>(`/rfqs/${id}`).then((r) => r.data),
  send: (id: string, version: number, workshopIds?: string[]) =>
    api.post<Rfq>(`/rfqs/${id}/send`, { version, workshopIds }).then((r) => r.data),
  changeStatus: (id: string, version: number, status: RfqStatus, reason?: string) =>
    api.patch<Rfq>(`/rfqs/${id}/status`, { version, status, reason }).then((r) => r.data),
  complete: (id: string, version: number) =>
    api.post<Rfq>(`/rfqs/${id}/complete`, { version }).then((r) => r.data),
  bids: (id: string) => api.get<Bid[]>(`/rfqs/${id}/bids`).then((r) => r.data),
  /** Chủ RFQ lưu và cập nhật lựa chọn báo giá kèm sản lượng phân bổ trước khi vào sản xuất. */
  saveSelection: (id: string, version: number, items: BidAllocationInput[]) =>
    api.put<Rfq>(`/rfqs/${id}/selection`, { version, items }).then((r) => r.data),
  /** Luồng tách bước: chủ RFQ chọn danh sách bidIds chấp nhận. */
  accept: (id: string, version: number, bidIds: string[]) =>
    api.post<Rfq>(`/rfqs/${id}/accept`, { version, bidIds }).then((r) => r.data),
  acceptedBids: (id: string) =>
    api.get<AcceptedBidsResponse>(`/rfqs/${id}/accepted-bids`).then((r) => r.data),
  assignBids: (id: string, version: number, items: BidAllocationInput[]) =>
    api.post(`/rfqs/${id}/assignments`, { version, items }).then((r) => r.data),
  allocateWorkshops: (id: string, version: number, items: WorkshopAllocationInput[]) =>
    api.post(`/rfqs/${id}/allocations`, { version, items }).then((r) => r.data),
  allocations: (id: string) =>
    api.get<RfqAllocationItem[]>(`/rfqs/${id}/allocations`).then((r) => r.data),

  // Ban quản lý
  adminList: (params: RfqListParams) =>
    api.get<Paginated<Rfq>>('/admin/rfqs', { params }).then((r) => r.data),
  invite: (id: string, version: number, workshopIds: string[]) =>
    api.post<Rfq>(`/admin/rfqs/${id}/invitations`, { version, workshopIds }).then((r) => r.data),

  // Artisan (xưởng nghệ nhân)
  invited: (params: RfqListParams) =>
    api.get<Paginated<Rfq>>('/rfqs/invited', { params }).then((r) => r.data),
  updateAllocationStatus: (allocationId: string, status: ArtisanAllocationTargetStatus) =>
    api.patch<OrderAllocation>(`/allocations/${allocationId}/status`, { status }).then((r) => r.data),
}
