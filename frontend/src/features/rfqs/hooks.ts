import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { RfqStatus } from '@/types/enums'
import {
  rfqsApi,
  type BidAllocationInput,
  type RfqListParams,
  type WorkshopAllocationInput,
} from './api'
import type { RfqInput } from './schemas'

export const rfqKeys = {
  all: ['rfqs'] as const,
  mine: (params: object) => ['rfqs', 'mine', params] as const,
  invited: (params: object) => ['rfqs', 'invited', params] as const,
  detail: (id: string) => ['rfqs', 'detail', id] as const,
  bids: (id: string) => ['rfqs', 'bids', id] as const,
  allocations: (id: string) => ['rfqs', 'allocations', id] as const,
  acceptedBids: (id: string) => ['rfqs', 'accepted-bids', id] as const,
}

export const useMyRfqs = (params: RfqListParams = {}) =>
  useQuery({ queryKey: rfqKeys.mine(params), queryFn: () => rfqsApi.mine(params) })

export const useInvitedRfqs = (params: RfqListParams = {}) =>
  useQuery({ queryKey: rfqKeys.invited(params), queryFn: () => rfqsApi.invited(params) })

export const useRfq = (id: string, enabled = true) =>
  useQuery({ queryKey: rfqKeys.detail(id), queryFn: () => rfqsApi.byId(id), enabled: enabled && Boolean(id) })

export const useRfqBids = (id: string, enabled = true) =>
  useQuery({ queryKey: rfqKeys.bids(id), queryFn: () => rfqsApi.bids(id), enabled: enabled && Boolean(id) })

export const useRfqAllocations = (id: string, enabled = true) =>
  useQuery({
    queryKey: rfqKeys.allocations(id),
    queryFn: () => rfqsApi.allocations(id),
    enabled: enabled && Boolean(id),
  })

export const useAcceptedRfqBids = (id: string, enabled = true) =>
  useQuery({
    queryKey: rfqKeys.acceptedBids(id),
    queryFn: () => rfqsApi.acceptedBids(id),
    enabled: enabled && Boolean(id),
  })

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

export function useSaveRfqSelection(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version, items }: { version: number; items: BidAllocationInput[] }) =>
      rfqsApi.saveSelection(id, version, items),
    // Luôn tải lại để cập nhật version & trạng thái nếu 409 conflict
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}

export function useAcceptRfqBids(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version, bidIds }: { version: number; bidIds: string[] }) =>
      rfqsApi.accept(id, version, bidIds),
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}

export function useAssignRfqBids(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version, items }: { version: number; items: BidAllocationInput[] }) =>
      rfqsApi.assignBids(id, version, items),
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}

export function useAllocateRfqWorkshops(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version, items }: { version: number; items: WorkshopAllocationInput[] }) =>
      rfqsApi.allocateWorkshops(id, version, items),
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}

export function useCompleteRfq(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version }: { version: number }) => rfqsApi.complete(id, version),
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}

export function useChangeRfqStatus(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ version, status }: { version: number; status: RfqStatus }) =>
      rfqsApi.changeStatus(id, version, status),
    // Luôn tải lại: nếu 409 (người khác vừa đổi) thì cần version mới
    onSettled: () => qc.invalidateQueries({ queryKey: rfqKeys.all }),
  })
}
