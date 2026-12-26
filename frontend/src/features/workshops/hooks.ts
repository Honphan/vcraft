import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PaginationParams } from '@/types/api'
import type { WorkshopApproval } from '@/types/enums'
import { workshopsApi } from './api'
import type { WorkshopProfileInput } from './schemas'

export const workshopKeys = {
  all: ['workshops'] as const,
  list: (params: object) => ['workshops', 'list', params] as const,
  map: ['workshops', 'map'] as const,
  detail: (slug: string) => ['workshops', 'detail', slug] as const,
  mine: ['workshops', 'mine'] as const,
  banks: ['banks'] as const,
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

function useWorkshopMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => qc.invalidateQueries({ queryKey: workshopKeys.all }),
  })
}

export const useSaveMyWorkshop = (exists: boolean) =>
  useWorkshopMutation((body: WorkshopProfileInput) =>
    exists ? workshopsApi.updateMine(body) : workshopsApi.createMine(body),
  )

export const useUploadWorkshopImages = () => useWorkshopMutation(workshopsApi.uploadImages)
export const useRemoveWorkshopImage = () => useWorkshopMutation(workshopsApi.removeImage)
export const useResubmitWorkshop = () => useWorkshopMutation(() => workshopsApi.resubmit())

export const useBanks = () =>
  useQuery({ queryKey: workshopKeys.banks, queryFn: workshopsApi.banks, staleTime: Infinity })
export const useSetBankAccount = () => useWorkshopMutation(workshopsApi.setBankAccount)
export const useRemoveBankAccount = () => useWorkshopMutation(() => workshopsApi.removeBankAccount())

export const useAddCertificate = () => useWorkshopMutation(workshopsApi.addCertificate)
export const useRemoveCertificate = () => useWorkshopMutation(workshopsApi.removeCertificate)
export const useSetCertificateImage = () =>
  useWorkshopMutation(({ id, file }: { id: string; file: File }) => workshopsApi.setCertificateImage(id, file))

export const useAdminWorkshops = (params: PaginationParams & { approvalStatus?: WorkshopApproval }) =>
  useQuery({ queryKey: workshopKeys.admin(params), queryFn: () => workshopsApi.adminList(params) })

export const useReviewWorkshop = () =>
  useWorkshopMutation(({ id, status, note }: { id: string; status: WorkshopApproval; note?: string }) =>
    workshopsApi.review(id, status, note),
  )

export const useVerifyCertificate = () =>
  useWorkshopMutation(({ id, verified }: { id: string; verified: boolean }) =>
    workshopsApi.verifyCertificate(id, verified),
  )
