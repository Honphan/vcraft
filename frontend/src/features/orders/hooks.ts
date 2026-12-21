import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth.store'
import { artworkKeys } from '@/features/artworks/hooks'
import { ordersApi, type Command, type Status } from './api'

export function useOrderScope() {
  const user = useAuthStore((s) => s.user)
  const artisan = user?.role === 'ARTISAN'
  return {
    artisan,
    base: artisan ? '/artisan/orders' : '/buyer/orders',
    key: ['orders', user?.id, user?.role] as const,
  }
}

const freshness = { staleTime: 0, refetchOnWindowFocus: true, refetchInterval: 30000 }

export function useOrders(page: number, status?: Status) {
  const { key, artisan } = useOrderScope()
  return useQuery({
    ...freshness,
    queryKey: [...key, 'list', page, status],
    queryFn: () => ordersApi.list(artisan, page, status),
  })
}

export function useOrder(id: string) {
  const { key } = useOrderScope()
  return useQuery({ ...freshness, queryKey: [...key, 'detail', id], queryFn: () => ordersApi.detail(id) })
}

export function useUpdateOrder(id: string) {
  const client = useQueryClient()
  const { key, artisan } = useOrderScope()
  return useMutation({
    mutationFn: (command: Command) => ordersApi.update(artisan, id, command),
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
    onSuccess: () => {
      toast.success('Đã cập nhật đơn hàng')
    },
    onSettled: async (_data, _error, command) => {
      await client.invalidateQueries({ queryKey: key })
      if (command.action === 'cancel') await client.invalidateQueries({ queryKey: artworkKeys.all })
    },
  })
}
