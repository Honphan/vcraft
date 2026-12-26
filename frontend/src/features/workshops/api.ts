import { api } from '@/lib/api-client'
import type { Bank, Paginated, PaginationParams, Workshop, WorkshopCertificate, WorkshopPin } from '@/types/api'
import type { WorkshopApproval } from '@/types/enums'
import type { BankAccountInput, CertificateInput, WorkshopProfileInput } from './schemas'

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
  /** Gửi duyệt lại sau khi bị từ chối */
  resubmit: () => api.post<Workshop>('/workshops/me/resubmit').then((r) => r.data),
  banks: () => api.get<Bank[]>('/workshops/banks').then((r) => r.data),
  setBankAccount: (body: BankAccountInput) =>
    api.put<Workshop>('/workshops/me/bank-account', body).then((r) => r.data),
  removeBankAccount: () => api.delete<Workshop>('/workshops/me/bank-account').then((r) => r.data),
  addCertificate: (body: CertificateInput) =>
    api.post<WorkshopCertificate>('/workshops/me/certificates', body).then((r) => r.data),
  setCertificateImage: (id: string, file: File) => {
    const form = new FormData()
    form.append('image', file)
    return api.put<WorkshopCertificate>(`/workshops/me/certificates/${id}/image`, form).then((r) => r.data)
  },
  removeCertificate: (id: string) => api.delete(`/workshops/me/certificates/${id}`),

  // Admin
  adminList: (params: PaginationParams & { approvalStatus?: WorkshopApproval }) =>
    api.get<Paginated<Workshop>>('/admin/workshops', { params }).then((r) => r.data),
  review: (id: string, approvalStatus: WorkshopApproval, note?: string) =>
    api.patch<Workshop>(`/admin/workshops/${id}/review`, { approvalStatus, note }).then((r) => r.data),
  verifyCertificate: (id: string, verified: boolean) =>
    api.patch<WorkshopCertificate>(`/admin/workshops/certificates/${id}`, { verified }).then((r) => r.data),
}
