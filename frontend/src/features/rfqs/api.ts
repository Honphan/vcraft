import { api } from '@/lib/api-client'
import type { Bid, OrderAllocation, Paginated, PaginationParams, Rfq } from '@/types/api'
import type { AllocationStatus, RfqStatus } from '@/types/enums'
import type { RfqInput } from './schemas'

export type RfqListParams = PaginationParams & { status?: RfqStatus }

export interface RfqAllocationItem extends OrderAllocation {
  bid?: Pick<Bid, 'id' | 'unitPrice' | 'leadDays' | 'offeredQuantity' | 'status' | 'workshop'>
}

export interface AdminAcceptedBidItem {
  id: string
  workshopId: string
  offeredQuantity: number
  allocation: OrderAllocation | null
}

export interface AdminAcceptedBidsResponse {
  id: string
  version: number
  status: RfqStatus
  quantity: number
  bids: AdminAcceptedBidItem[]
}

export type ArtisanAllocationTargetStatus =
  | typeof AllocationStatus.IN_PRODUCTION
  | typeof AllocationStatus.COMPLETED

export const rfqsApi = {
  // Buyer
  create: (body: RfqInput) => api.post<Rfq>('/rfqs', body).then((r) => r.data),
  mine: (params: RfqListParams) => api.get<Paginated<Rfq>>('/rfqs/mine', { params }).then((r) => r.data),
  byId: (id: string) => api.get<Rfq>(`/rfqs/${id}`).then((r) => r.data),
  send: (id: string, version: number, workshopIds?: string[]) =>
    api.post<Rfq>(`/rfqs/${id}/send`, { version, workshopIds }).then((r) => r.data),
  changeStatus: (id: string, version: number, status: RfqStatus) =>
    api.patch<Rfq>(`/rfqs/${id}/status`, { version, status }).then((r) => r.data),
  complete: (id: string, version: number) =>
    api.post<Rfq>(`/rfqs/${id}/complete`, { version }).then((r) => r.data),
  bids: (id: string) => api.get<Bid[]>(`/rfqs/${id}/bids`).then((r) => r.data),
  /** Buyer chỉ chọn danh sách bidIds chấp nhận; Admin sẽ phân bổ sản lượng riêng. */
  accept: (id: string, version: number, bidIds: string[]) =>
    api.post<Rfq>(`/rfqs/${id}/accept`, { version, bidIds }).then((r) => r.data),
  allocations: (id: string) =>
    api.get<RfqAllocationItem[]>(`/rfqs/${id}/allocations`).then((r) => r.data),

  // Admin
  adminAcceptedBids: (id: string) =>
    api.get<AdminAcceptedBidsResponse>(`/admin/rfqs/${id}/accepted-bids`).then((r) => r.data),
  adminAllocateBids: (
    id: string,
    version: number,
    items: { bidId: string; allocatedQuantity: number }[],
  ) => api.post(`/admin/rfqs/${id}/allocations`, { version, items }).then((r) => r.data),
  adminAllocateWorkshops: (
    id: string,
    version: number,
    items: { workshopId: string; allocatedQuantity: number }[],
  ) => api.post(`/rfqs/${id}/allocations`, { version, items }).then((r) => r.data),

  // Artisan
  invited: (params: RfqListParams) =>
    api.get<Paginated<Rfq>>('/rfqs/invited', { params }).then((r) => r.data),
  updateAllocationStatus: (allocationId: string, status: ArtisanAllocationTargetStatus) =>
    api.patch<OrderAllocation>(`/allocations/${allocationId}/status`, { status }).then((r) => r.data),
}
