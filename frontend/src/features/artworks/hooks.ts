import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { artworksApi, type ArtworkListParams } from './api'
import type { ArtworkInput } from './schemas'

export const artworkKeys = {
  all: ['artworks'] as const,
  list: (params: object) => ['artworks', 'list', params] as const,
  detail: (slug: string) => ['artworks', 'detail', slug] as const,
  mine: ['artworks', 'mine'] as const,
}

export const useArtworks = (params: ArtworkListParams = {}) =>
  useQuery({
    queryKey: artworkKeys.list(params),
    queryFn: () => artworksApi.list(params),
    placeholderData: keepPreviousData,
  })

export const useArtwork = (slug: string) =>
  useQuery({ queryKey: artworkKeys.detail(slug), queryFn: () => artworksApi.bySlug(slug) })

export const useMyArtworks = () => useQuery({ queryKey: artworkKeys.mine, queryFn: artworksApi.mine })

export function useCreateArtwork() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: ArtworkInput) => artworksApi.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: artworkKeys.all }),
  })
}

export function useUploadArtworkImages(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (files: File[]) => artworksApi.uploadImages(id, files),
    onSuccess: () => qc.invalidateQueries({ queryKey: artworkKeys.all }),
  })
}
