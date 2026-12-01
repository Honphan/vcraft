import { api } from '@/lib/api-client'
import type { Artwork, ImageAsset, Paginated, PaginationParams } from '@/types/api'
import type { ArtworkInput } from './schemas'

export type ArtworkListParams = PaginationParams & { workshopId?: string; theme?: string }

export const artworksApi = {
  list: (params: ArtworkListParams) =>
    api.get<Paginated<Artwork>>('/artworks', { params }).then((r) => r.data),
  bySlug: (slug: string) => api.get<Artwork>(`/artworks/${slug}`).then((r) => r.data),

  // Artisan
  mine: () => api.get<Artwork[]>('/artworks/mine').then((r) => r.data),
  create: (body: ArtworkInput) => api.post<Artwork>('/artworks', body).then((r) => r.data),
  update: (id: string, body: Partial<ArtworkInput>) =>
    api.patch<Artwork>(`/artworks/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/artworks/${id}`),
  uploadImages: (id: string, files: File[]) => {
    const form = new FormData()
    files.forEach((f) => form.append('images', f))
    return api.post<ImageAsset[]>(`/artworks/${id}/images`, form).then((r) => r.data)
  },
}
