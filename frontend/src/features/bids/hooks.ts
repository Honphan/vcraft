import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rfqsApi, type ArtisanAllocationTargetStatus } from '@/features/rfqs/api'
import { rfqKeys } from '@/features/rfqs/hooks'
import { bidsApi } from './api'
import type { BidInput } from './schemas'

export const bidKeys = { mine: ['bids', 'mine'] as const }

export const useMyBids = (params: { page?: number; limit?: number } = {}, enabled = true) =>
  useQuery({ queryKey: [...bidKeys.mine, params], queryFn: () => bidsApi.mine(params), enabled })

export function useSubmitBid(rfqId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: BidInput) => bidsApi.submit(rfqId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: bidKeys.mine })
      void qc.invalidateQueries({ queryKey: rfqKeys.all })
    },
  })
}

export function useWithdrawBid() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (bidId: string) => bidsApi.withdraw(bidId),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: bidKeys.mine })
      void qc.invalidateQueries({ queryKey: rfqKeys.all })
    },
  })
}

export function useUpdateAllocationStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      allocationId,
      status,
    }: {
      allocationId: string
      status: ArtisanAllocationTargetStatus
    }) => rfqsApi.updateAllocationStatus(allocationId, status),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: bidKeys.mine })
      void qc.invalidateQueries({ queryKey: rfqKeys.all })
    },
  })
}
