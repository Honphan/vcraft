import { api } from '@/lib/api-client'
import type { Paginated, PaginationParams, Workshop, WorkshopPin } from '@/types/api'
import type { WorkshopApproval } from '@/types/enums'
import type { WorkshopProfileInput } from './schemas'

export const workshopsApi = {
  list: (params: PaginationParams & { visiting?: 'true' | 'false' }) =>
    api.get<Paginated<Workshop>>('/workshops', { params }).then((r) => r.data),
  mapPins: () => api.get<WorkshopPin[]>('/workshops/map').then((r) => r.data),
  bySlug: (slug: string) => api.get<Workshop>(`/workshops/${slug}`).then((r) => r.data),

  // Artisan
  mine: () => api.get<Workshop | null>('/workshops/me').then((r) => r.data),
  createMine: (body: WorkshopProfileInput) => api.post<Workshop>('/workshops/me', body).then((r) => r.data),
  updateMine: (body: Partial<WorkshopProfileInput>) =>
    api.patch<Workshop>('/workshops/me', body).then((r) => r.data),
  uploadImages: (files: File[]) => {
    const form = new FormData()
    files.forEach((f) => form.append('images', f))
    return api.post<Workshop>('/workshops/me/images', form).then((r) => r.data)
  },
  removeImage: (imageId: string) => api.delete(`/workshops/me/images/${imageId}`),

  // Admin
  adminList: (params: PaginationParams & { approvalStatus?: WorkshopApproval }) =>
    api.get<Paginated<Workshop>>('/admin/workshops', { params }).then((r) => r.data),
  review: (id: string, approvalStatus: WorkshopApproval) =>
    api.patch<Workshop>(`/admin/workshops/${id}/review`, { approvalStatus }).then((r) => r.data),
}
