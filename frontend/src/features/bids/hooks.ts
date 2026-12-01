import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rfqKeys } from '@/features/rfqs/hooks'
import { bidsApi } from './api'
import type { BidInput } from './schemas'

export const bidKeys = { mine: ['bids', 'mine'] as const }

export const useMyBids = () => useQuery({ queryKey: bidKeys.mine, queryFn: bidsApi.mine })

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
