import { api } from '@/lib/api-client'
import type { Bid } from '@/types/api'
import type { BidInput } from './schemas'

export const bidsApi = {
  submit: (rfqId: string, body: BidInput) => api.post<Bid>(`/rfqs/${rfqId}/bids`, body).then((r) => r.data),
  mine: () => api.get<Bid[]>('/bids/mine').then((r) => r.data),
  finish: (id: string) => api.patch(`/allocations/${id}/status`, { status: 'COMPLETED' }),
  withdraw: (id: string) => api.patch<Bid>(`/bids/${id}/withdraw`).then((r) => r.data),
}
