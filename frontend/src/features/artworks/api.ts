import { api } from '@/lib/api-client'
import type { Artwork, ImageAsset, Paginated, PaginationParams } from '@/types/api'
import type { ArtworkInput, ArtworkSalesInput, InventoryInput } from './schemas'

export type ArtworkListParams = PaginationParams & {
  workshopId?: string
  theme?: string
  ids?: string[]
}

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
  mine: () => api.get<Artwork[]>('/artworks/mine').then((r) => r.data),
  create: (body: ArtworkInput) => api.post<Artwork>('/artworks', body).then((r) => r.data),
  update: (
    id: string,
    body: Partial<Omit<ArtworkInput, 'displayPrice'>> & { displayPrice?: number | null },
  ) => api.patch<Artwork>(`/artworks/${id}`, body).then((r) => r.data),
  updateSales: (id: string, body: ArtworkSalesInput) =>
    api.patch<Artwork>(`/artworks/${id}`, body).then((r) => r.data),
  adjustInventory: (id: string, body: InventoryInput) =>
    api.patch<Artwork>(`/artworks/${id}/inventory`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/artworks/${id}`),
  uploadImages: (id: string, files: File[]) => {
    const form = new FormData()
    files.forEach((f) => form.append('images', f))
    return api.post<ImageAsset[]>(`/artworks/${id}/images`, form).then((r) => r.data)
  },
}
