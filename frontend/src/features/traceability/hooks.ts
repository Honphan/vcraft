import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { traceabilityApi, type CreateBatchInput, type CreateStepInput } from './api'

export const batchKeys = {
  all: ['batches'] as const,
  mine: ['batches', 'mine'] as const,
  detail: (id: string) => ['batches', 'detail', id] as const,
  qr: (id: string) => ['batches', 'qr', id] as const,
  trace: (code: string) => ['trace', code] as const,
}

export const useTrace = (batchCode: string) =>
  useQuery({ queryKey: batchKeys.trace(batchCode), queryFn: () => traceabilityApi.trace(batchCode) })

export const useMyBatches = () => useQuery({ queryKey: batchKeys.mine, queryFn: traceabilityApi.mine })

export const useBatch = (id: string) =>
  useQuery({ queryKey: batchKeys.detail(id), queryFn: () => traceabilityApi.byId(id) })

/** Tải ảnh QR một lần, tự thu hồi object URL khi rời trang. */
export function useBatchQr(id: string) {
  const query = useQuery({
    queryKey: batchKeys.qr(id),
    queryFn: () => traceabilityApi.qrObjectUrl(id),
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

export function useCreateBatch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateBatchInput) => traceabilityApi.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: batchKeys.all }),
  })
}

export function useAddStep(batchId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateStepInput) => traceabilityApi.addStep(batchId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: batchKeys.detail(batchId) }),
  })
}
