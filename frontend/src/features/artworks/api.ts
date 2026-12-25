import { api } from '@/lib/api-client'
import type { Artwork, ImageAsset, Paginated, PaginationParams } from '@/types/api'
import type { ArtworkStatus } from '@/types/enums'
import type { ArtworkInput } from './schemas'

export type ArtworkListParams = PaginationParams & {
  workshopId?: string
  theme?: string
  ids?: string[]
}

export type MyArtworkListParams = PaginationParams & { status?: ArtworkStatus }

export const artworksApi = {
  list: (params: ArtworkListParams) =>
    api
      .get<Paginated<Artwork>>('/artworks', {
        params: {
          ...params,
          ids: params.ids?.length ? params.ids.join(',') : undefined,
        },
      })
      .then((r) => r.data),
  byIds: (ids: string[]) =>
    api
      .get<Paginated<Artwork>>('/artworks', {
        params: { ids: ids.join(','), limit: Math.min(50, Math.max(1, ids.length)) },
      })
      .then((r) => r.data),
  bySlug: (slug: string) => api.get<Artwork>(`/artworks/${slug}`).then((r) => r.data),

  // Artisan
  mine: (params: MyArtworkListParams) =>
    api.get<Paginated<Artwork>>('/artworks/mine', { params }).then((r) => r.data),
  mineById: (id: string) => api.get<Artwork>(`/artworks/mine/${id}`).then((r) => r.data),
  create: (body: ArtworkInput) => api.post<Artwork>('/artworks', body).then((r) => r.data),
  update: (id: string, body: Partial<ArtworkInput>) =>
    api.patch<Artwork>(`/artworks/${id}`, body).then((r) => r.data),
  /** Cộng (> 0) hoặc trừ (< 0) tồn kho */
  adjustInventory: (id: string, delta: number) =>
    api.patch<Artwork>(`/artworks/${id}/inventory`, { delta }).then((r) => r.data),
  remove: (id: string) => api.delete(`/artworks/${id}`),
  removeImage: (id: string, imageId: string) => api.delete(`/artworks/${id}/images/${imageId}`),
  uploadImages: (id: string, files: File[]) => {
    const form = new FormData()
    files.forEach((f) => form.append('images', f))
    return api.post<ImageAsset[]>(`/artworks/${id}/images`, form).then((r) => r.data)
  },
}
