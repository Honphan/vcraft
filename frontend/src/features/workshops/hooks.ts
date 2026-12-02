import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PaginationParams } from '@/types/api'
import type { WorkshopApproval } from '@/types/enums'
import { workshopsApi } from './api'

export const workshopKeys = {
  all: ['workshops'] as const,
  list: (params: object) => ['workshops', 'list', params] as const,
  map: ['workshops', 'map'] as const,
  detail: (slug: string) => ['workshops', 'detail', slug] as const,
  mine: ['workshops', 'mine'] as const,
  admin: (params: object) => ['workshops', 'admin', params] as const,
}

export const useWorkshops = (params: PaginationParams & { visiting?: 'true' | 'false' } = {}) =>
  useQuery({
    queryKey: workshopKeys.list(params),
    queryFn: () => workshopsApi.list(params),
    placeholderData: keepPreviousData,
  })

export const useWorkshopPins = () => useQuery({ queryKey: workshopKeys.map, queryFn: workshopsApi.mapPins })

export const useWorkshop = (slug: string) =>
  useQuery({ queryKey: workshopKeys.detail(slug), queryFn: () => workshopsApi.bySlug(slug) })

export const useMyWorkshop = () => useQuery({ queryKey: workshopKeys.mine, queryFn: workshopsApi.mine })

export function useSaveMyWorkshop(exists: boolean) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: exists ? workshopsApi.updateMine : workshopsApi.createMine,
    onSuccess: () => qc.invalidateQueries({ queryKey: workshopKeys.all }),
  })
}

export function useUploadWorkshopImages() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: workshopsApi.uploadImages,
    onSuccess: () => qc.invalidateQueries({ queryKey: workshopKeys.mine }),
  })
}

export const useAdminWorkshops = (params: PaginationParams & { approvalStatus?: WorkshopApproval }) =>
  useQuery({ queryKey: workshopKeys.admin(params), queryFn: () => workshopsApi.adminList(params) })

export function useReviewWorkshop() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: WorkshopApproval }) => workshopsApi.review(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: workshopKeys.all }),
  })
}
