import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import {
  traceabilityApi,
  type BatchListParams,
  type CreateBatchInput,
  type CreateStepInput,
  type UpdateBatchInput,
} from './api'

export const batchKeys = {
  all: ['batches'] as const,
  mine: ['batches', 'mine'] as const,
  detail: (id: string) => ['batches', 'detail', id] as const,
  qr: (id: string) => ['batches', 'qr', id] as const,
  publicQr: (code: string) => ['trace', 'qr', code] as const,
  trace: (code: string) => ['trace', code] as const,
}

export const useTrace = (batchCode: string) =>
  useQuery({ queryKey: batchKeys.trace(batchCode), queryFn: () => traceabilityApi.trace(batchCode) })

export const useMyBatches = (params: BatchListParams = {}, enabled = true) =>
  useQuery({
    queryKey: [...batchKeys.mine, params],
    queryFn: () => traceabilityApi.mine(params),
    enabled,
  })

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

/** Tải ảnh QR công khai theo mã lô khi người dùng mở popup, tự thu hồi object URL. */
export function usePublicBatchQr(batchCode: string, enabled: boolean) {
  const query = useQuery({
    queryKey: batchKeys.publicQr(batchCode),
    queryFn: () => traceabilityApi.publicQrObjectUrl(batchCode),
    enabled: enabled && Boolean(batchCode),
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

export function useUpdateBatch(batchId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateBatchInput) => traceabilityApi.update(batchId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: batchKeys.detail(batchId) })
      void qc.invalidateQueries({ queryKey: batchKeys.mine })
    },
  })
}

export function useAddStep(batchId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateStepInput) => traceabilityApi.addStep(batchId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: batchKeys.detail(batchId) }),
  })
}

export function useRemoveStep(batchId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (stepId: string) => traceabilityApi.removeStep(batchId, stepId),
    onSuccess: () => qc.invalidateQueries({ queryKey: batchKeys.detail(batchId) }),
  })
}

export function useUploadStepImages(batchId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ stepId, files }: { stepId: string; files: File[] }) =>
      traceabilityApi.uploadStepImages(batchId, stepId, files),
    onSuccess: () => qc.invalidateQueries({ queryKey: batchKeys.detail(batchId) }),
  })
}
