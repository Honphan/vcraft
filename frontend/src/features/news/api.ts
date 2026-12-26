import { api } from '@/lib/api-client'
import type { NewsPost, Paginated, PaginationParams } from '@/types/api'

export interface NewsInput {
  title: string
  body: string
  isPublished?: boolean
}

export const newsApi = {
  list: (params: PaginationParams) => api.get<Paginated<NewsPost>>('/news', { params }).then((r) => r.data),
  bySlug: (slug: string) => api.get<NewsPost>(`/news/${slug}`).then((r) => r.data),

  // Admin
  adminList: (params: PaginationParams) =>
    api.get<Paginated<NewsPost>>('/admin/news', { params }).then((r) => r.data),
  create: (body: NewsInput) => api.post<NewsPost>('/admin/news', body).then((r) => r.data),
  update: (id: string, body: Partial<NewsInput>) =>
    api.patch<NewsPost>(`/admin/news/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/admin/news/${id}`),
  setCover: (id: string, file: File) => {
    const form = new FormData()
    form.append('image', file)
    return api.put<NewsPost>(`/admin/news/${id}/cover`, form).then((r) => r.data)
  },
  removeCover: (id: string) => api.delete<NewsPost>(`/admin/news/${id}/cover`).then((r) => r.data),
}
