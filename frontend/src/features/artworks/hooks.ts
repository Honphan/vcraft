import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { artworksApi, type ArtworkListParams, type MyArtworkListParams } from './api'
import type { ArtworkInput } from './schemas'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const artworkKeys = {
  all: ['artworks'] as const,
  list: (params: object) => ['artworks', 'list', params] as const,
  byIds: (ids: string[]) => ['artworks', 'by-ids', ids] as const,
  detail: (slug: string) => ['artworks', 'detail', slug] as const,
  mine: (params: object) => ['artworks', 'mine', params] as const,
  mineDetail: (id: string) => ['artworks', 'mine-detail', id] as const,
}

export const useArtworks = (params: ArtworkListParams = {}, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: artworkKeys.list(params),
    queryFn: () => artworksApi.list(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
  })

export function useArtworksByIds(ids: string[], options?: { enabled?: boolean }) {
  const normalizedIds = useMemo(
    () => Array.from(new Set(ids.filter((id) => UUID_RE.test(id)))).sort(),
    [ids],
  )
  return useQuery({
    queryKey: artworkKeys.byIds(normalizedIds),
    queryFn: () => artworksApi.byIds(normalizedIds),
    placeholderData: keepPreviousData,
    enabled: (options?.enabled ?? true) && normalizedIds.length > 0,
    staleTime: 30_000,
  })
}

export const useArtwork = (slug: string) =>
  useQuery({ queryKey: artworkKeys.detail(slug), queryFn: () => artworksApi.bySlug(slug) })

export const useMyArtworks = (params: MyArtworkListParams = {}, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: artworkKeys.mine(params),
    queryFn: () => artworksApi.mine(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
  })

export const useMyArtwork = (id: string) =>
  useQuery({
    queryKey: artworkKeys.mineDetail(id),
    queryFn: () => artworksApi.mineById(id),
    enabled: Boolean(id),
  })

function useArtworkMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => qc.invalidateQueries({ queryKey: artworkKeys.all }),
  })
}

export const useCreateArtwork = () => useArtworkMutation((body: ArtworkInput) => artworksApi.create(body))

export const useUpdateArtwork = (id: string) =>
  useArtworkMutation((body: Partial<ArtworkInput>) => artworksApi.update(id, body))

export const useAdjustInventory = (id: string) =>
  useArtworkMutation((delta: number) => artworksApi.adjustInventory(id, delta))

export const useUploadArtworkImages = () =>
  useArtworkMutation(({ id, files }: { id: string; files: File[] }) => artworksApi.uploadImages(id, files))

export const useRemoveArtworkImage = (id: string) =>
  useArtworkMutation((imageId: string) => artworksApi.removeImage(id, imageId))

export function useDeleteArtwork(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => artworksApi.remove(id),
    onSuccess: () => {
      // Bỏ chi tiết trước để trang đang mở không tải lại tác phẩm vừa xoá
      qc.removeQueries({ queryKey: artworkKeys.mineDetail(id) })
      return qc.invalidateQueries({ queryKey: ['artworks', 'mine'] })
    },
  })
}
