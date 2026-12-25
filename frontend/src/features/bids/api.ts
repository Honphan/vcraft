import { api } from '@/lib/api-client'
import type { Bid, Paginated, PaginationParams } from '@/types/api'
import type { BidInput } from './schemas'

export const bidsApi = {
  submit: (rfqId: string, body: BidInput) => api.post<Bid>(`/rfqs/${rfqId}/bids`, body).then((r) => r.data),
  mine: (params: Pick<PaginationParams, 'page' | 'limit'>) =>
    api.get<Paginated<Bid>>('/bids/mine', { params }).then((r) => r.data),
  withdraw: (id: string) => api.patch<Bid>(`/bids/${id}/withdraw`).then((r) => r.data),
}
