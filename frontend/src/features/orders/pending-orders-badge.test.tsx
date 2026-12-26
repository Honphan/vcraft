import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { toast } from 'sonner'
import type { Order } from '@/types/api'
import { ordersApi } from './api'
import { PendingOrdersBadge } from './components/PendingOrdersBadge'

const page = (total: number) => ({ items: [] as Order[], meta: { page: 1, limit: 1, total, totalPages: total } })

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('menu của xưởng tự cập nhật số đơn chờ và báo khi có đơn mới', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const list = vi.spyOn(ordersApi, 'list').mockResolvedValue(page(1))
  const info = vi.spyOn(toast, 'info')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PendingOrdersBadge />
    </QueryClientProvider>,
  )
  expect(await screen.findByText('1')).toBeInTheDocument()
  expect(list).toHaveBeenCalledWith('workshop', { limit: 1, status: 'PENDING' })
  expect(info).not.toHaveBeenCalled()

  list.mockResolvedValue(page(3))
  await act(() => vi.advanceTimersByTimeAsync(60_000))
  expect(await screen.findByText('3')).toBeInTheDocument()
  expect(info).toHaveBeenCalledTimes(1)
})
