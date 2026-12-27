import { api } from '@/lib/api-client'
import type { ImageAsset, Paginated, PaginationParams, ProductionBatch, ProductionStep, TraceData } from '@/types/api'
import type { BatchStatus, StepKind } from '@/types/enums'

export interface CreateBatchInput {
  artworkId: string
  quantity: number
  publicVisible?: boolean
}

export interface UpdateBatchInput {
  quantity?: number
  status?: BatchStatus
  publicVisible?: boolean
}

export interface CreateStepInput {
  kind: StepKind
  title: string
  description?: string
  occurredAt: string
}

export type BatchListParams = Pick<PaginationParams, 'page' | 'limit'> & {
  status?: BatchStatus
  artworkId?: string
}

export const traceabilityApi = {
  /** Public — trang quét QR */
  trace: (batchCode: string) =>
    api.get<TraceData>(`/public/trace/${encodeURIComponent(batchCode)}`).then((r) => r.data),
  /** Ảnh QR công khai (PNG) — trả về object URL để xem popup hoặc tải về */
  publicQrObjectUrl: async (batchCode: string) => {
    const res = await api.get<Blob>(`/public/trace/${encodeURIComponent(batchCode)}/qr`, {
      responseType: 'blob',
    })
    return URL.createObjectURL(res.data)
  },

  // Artisan
  mine: (params: BatchListParams) =>
    api.get<Paginated<ProductionBatch>>('/batches', { params }).then((r) => r.data),
  byId: (id: string) => api.get<ProductionBatch>(`/batches/${id}`).then((r) => r.data),
  create: (body: CreateBatchInput) => api.post<ProductionBatch>('/batches', body).then((r) => r.data),
  update: (id: string, body: UpdateBatchInput) =>
    api.patch<ProductionBatch>(`/batches/${id}`, body).then((r) => r.data),
  addStep: (batchId: string, body: CreateStepInput) =>
    api.post<ProductionStep>(`/batches/${batchId}/steps`, body).then((r) => r.data),
  removeStep: (batchId: string, stepId: string) =>
    api.delete(`/batches/${batchId}/steps/${stepId}`),
  uploadStepImages: (batchId: string, stepId: string, files: File[]) => {
    const form = new FormData()
    files.forEach((f) => form.append('images', f))
    return api.post<ImageAsset[]>(`/batches/${batchId}/steps/${stepId}/images`, form).then((r) => r.data)
  },
  /** Ảnh QR (PNG) — trả về object URL để hiển thị / tải về */
  qrObjectUrl: async (batchId: string) => {
    const res = await api.get<Blob>(`/batches/${batchId}/qr`, { responseType: 'blob' })
    return URL.createObjectURL(res.data)
  },
}
