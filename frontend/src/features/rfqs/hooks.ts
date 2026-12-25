import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RfqStatus } from '@/types/enums'
import { rfqsApi, type RfqListParams } from './api'
import type { RfqInput } from './schemas'

export const rfqKeys = {
  all: ['rfqs'] as const,
  mine: (params: object) => ['rfqs', 'mine', params] as const,
  invited: (params: object) => ['rfqs', 'invited', params] as const,
  detail: (id: string) => ['rfqs', 'detail', id] as const,
  bids: (id: string) => ['rfqs', 'bids', id] as const,
}

export const useMyRfqs = (params: RfqListParams = {}) =>
  useQuery({ queryKey: rfqKeys.mine(params), queryFn: () => rfqsApi.mine(params) })

export const useInvitedRfqs = (params: RfqListParams = {}) =>
  useQuery({ queryKey: rfqKeys.invited(params), queryFn: () => rfqsApi.invited(params) })

export const useRfq = (id: string) => useQuery({ queryKey: rfqKeys.detail(id), queryFn: () => rfqsApi.byId(id) })

export const useRfqBids = (id: string, enabled = true) =>
  useQuery({ queryKey: rfqKeys.bids(id), queryFn: () => rfqsApi.bids(id), enabled })

export function useCreateRfq() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: RfqInput) => rfqsApi.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}

export function useSendRfq(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version, workshopIds }: { version: number; workshopIds?: string[] }) =>
      rfqsApi.send(id, version, workshopIds),
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}

export function useChangeRfqStatus(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version, status }: { version: number; status: RfqStatus }) =>
      status === RfqStatus.DELIVERED ? rfqsApi.complete(id, version) : rfqsApi.changeStatus(id, version, status),
    // Luôn tải lại: nếu 409 (người khác vừa đổi) thì cần version mới
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}
