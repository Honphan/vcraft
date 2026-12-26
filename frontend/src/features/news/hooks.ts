import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PaginationParams } from '@/types/api'
import { newsApi, type NewsInput } from './api'

export const newsKeys = {
  all: ['news'] as const,
  list: (params: object) => ['news', 'list', params] as const,
  detail: (slug: string) => ['news', 'detail', slug] as const,
  admin: (params: object) => ['news', 'admin', params] as const,
}

export const useNewsList = (params: PaginationParams = {}) =>
  useQuery({ queryKey: newsKeys.list(params), queryFn: () => newsApi.list(params) })

export const useNewsPost = (slug: string) =>
  useQuery({ queryKey: newsKeys.detail(slug), queryFn: () => newsApi.bySlug(slug) })

export const useAdminNews = (params: PaginationParams = {}) =>
  useQuery({ queryKey: newsKeys.admin(params), queryFn: () => newsApi.adminList(params) })

export function useCreateNews() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: NewsInput) => newsApi.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: newsKeys.all }),
  })
}

export function useUpdateNews() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<NewsInput> }) => newsApi.update(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: newsKeys.all }),
  })
}

/** `file` là ảnh bìa mới, null để bỏ ảnh bìa. */
export function useSaveNewsCover() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File | null }) =>
      file ? newsApi.setCover(id, file) : newsApi.removeCover(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: newsKeys.all }),
  })
}

export function useDeleteNews() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => newsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: newsKeys.all }),
  })
}

export function useTogglePublishNews() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) => newsApi.update(id, { isPublished }),
    onSuccess: () => qc.invalidateQueries({ queryKey: newsKeys.all }),
  })
}
