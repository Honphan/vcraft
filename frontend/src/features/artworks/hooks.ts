import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { artworksApi, type ArtworkListParams } from './api'
import type { ArtworkInput, ArtworkSalesInput, InventoryInput } from './schemas'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const artworkKeys = {
  all: ['artworks'] as const,
  list: (params: object) => ['artworks', 'list', params] as const,
  byIds: (ids: string[]) => ['artworks', 'by-ids', ids] as const,
  detail: (slug: string) => ['artworks', 'detail', slug] as const,
  mine: ['artworks', 'mine'] as const,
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

export const useMyArtworks = () =>
  useQuery({ queryKey: artworkKeys.mine, queryFn: artworksApi.mine })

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

export function useUpdateArtworkSales(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: ArtworkSalesInput) => artworksApi.updateSales(id, body),
    onSettled: () => qc.invalidateQueries({ queryKey: artworkKeys.all }),
  })
}

export function useAdjustArtworkInventory(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: InventoryInput) => artworksApi.adjustInventory(id, body),
    onSettled: () => qc.invalidateQueries({ queryKey: artworkKeys.all }),
  })
}
