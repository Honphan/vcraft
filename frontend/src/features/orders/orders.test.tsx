import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { api } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth.store'
import type { User } from '@/types/api'
import OrdersPage from './pages/OrdersPage'
import OrderDetailPage from './pages/OrderDetailPage'
import type { Order } from './api'
import { availableActions, labels, normalizeAmount } from './policy'

vi.mock('@/lib/api-client', () => ({
  api: { get: vi.fn(), post: vi.fn() },
  getErrorMessage: (e: Error) => e.message,
}))
const order: Order = {
  id: 'abc',
  orderCode: 'VC-100',
  status: 'PENDING',
  paymentMethod: 'COD',
  paymentStatus: 'UNPAID',
  receiverName: 'An',
  receiverPhone: '0900000000',
  deliveryAddress: 'Bắc Ninh',
  note: null,
  shippingFee: '0.00',
  totalAmount: '250000.00',
  createdAt: '2026-02-01T12:00:00Z',
  expiresAt: null,
  paidAt: null,
  confirmedAt: null,
  cancelledAt: null,
  cancelReason: null,
  items: [
    {
      id: 'a',
      artworkId: '12345678-1234-1234-1234-123456789012',
      quantity: 1,
      unitPrice: '250000.00',
      lineTotal: '250000.00',
    },
  ],
}
function mount(artisan: boolean, initial: Order, path = '/orders/abc') {
  let current = initial
  useAuthStore.setState({ user: { id: 'u', role: artisan ? 'ARTISAN' : 'BUYER' } as User })
  vi.mocked(api.get).mockImplementation(async (url) => ({
    data:
      url === '/orders/abc'
        ? current
        : url === '/artworks'
          ? { items: [] }
          : { items: [current], meta: { page: 1, totalPages: 3, total: 30, limit: 12 } },
  }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return (next: Order) => {
    current = next
  }
}
afterEach(() => {
  vi.resetAllMocks()
  useAuthStore.getState().clear()
})

it('xưởng xử lý đơn COD từ lúc tiếp nhận đến khi thu tiền', async () => {
  const change = mount(true, order)
  const steps = [
    ['confirm', 'CONFIRMED'],
    ['process', 'PROCESSING'],
    ['ship', 'SHIPPING'],
    ['deliver', 'DELIVERED'],
  ] as const
  for (const [action, status] of steps) {
    vi.mocked(api.post).mockImplementationOnce(async () => {
      change({ ...order, status })
      return { data: {} }
    })
    fireEvent.click(await screen.findByText(labels[action]))
    fireEvent.click(screen.getByText('Đồng ý'))
    await waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/artisan/orders/abc/' + action, undefined))
  }
  vi.mocked(api.post).mockImplementationOnce(async () => {
    change({ ...order, status: 'DELIVERED', paymentStatus: 'PAID' })
    return { data: {} }
  })
  fireEvent.click(await screen.findByText(labels.payment))
  expect(screen.queryByLabelText(/Mã giao dịch/)).toBeNull()
  fireEvent.change(screen.getByLabelText(/Số tiền thực nhận/), { target: { value: '250000' } })
  fireEvent.click(screen.getByText('Đồng ý'))
  await screen.findByText('Đã thanh toán')
  expect(api.post).toHaveBeenLastCalledWith('/artisan/orders/abc/payment', { receivedAmount: '250000.00' })
  expect(api.post).toHaveBeenCalledTimes(5)
})

it.each([true, false])('lọc và phân trang theo đúng vai trò, artisan=%s', async (artisan) => {
  mount(artisan, order, '/orders?page=3')
  const url = artisan ? '/artisan/orders' : '/orders/mine'
  await screen.findByText('VC-100')
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'PENDING' } })
  await waitFor(() =>
    expect(api.get).toHaveBeenCalledWith(url, { params: { page: 1, limit: 12, status: 'PENDING' } }),
  )
  fireEvent.click(await screen.findByText('Trang sau'))
  await waitFor(() =>
    expect(api.get).toHaveBeenCalledWith(url, { params: { page: 2, limit: 12, status: 'PENDING' } }),
  )
})

it('người mua gửi đúng trạng thái khi hủy và thấy trạng thái mới sau xung đột', async () => {
  const change = mount(false, order)
  vi.mocked(api.post).mockImplementationOnce(async () => {
    change({ ...order, status: 'CONFIRMED' })
    throw new Error('Đơn đã thay đổi')
  })
  fireEvent.click(await screen.findByText('Hủy đơn'))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Đặt nhầm ' } })
  fireEvent.click(screen.getByText('Đồng ý'))
  await screen.findByText('Đã xác nhận')
  expect(api.post).toHaveBeenCalledWith('/orders/abc/cancel', { expectedStatus: 'PENDING', reason: 'Đặt nhầm' })
  expect(screen.queryByText('Hủy đơn')).toBeNull()
  expect(screen.queryByText('Bắt đầu chuẩn bị')).toBeNull()
})

it('kiểm tra tiền chuyển khoản trước khi cho xưởng chuẩn bị hàng', async () => {
  const bank = { ...order, status: 'CONFIRMED', paymentMethod: 'BANK_TRANSFER' } as const
  const change = mount(true, bank)
  vi.mocked(api.post).mockImplementationOnce(async () => {
    change({ ...bank, paymentStatus: 'PAID' })
    return { data: {} }
  })
  fireEvent.click(await screen.findByText('Xác nhận thanh toán'))
  const amount = screen.getByLabelText(/Số tiền thực nhận/)
  fireEvent.change(amount, { target: { value: '100' } })
  fireEvent.change(screen.getByLabelText(/Mã giao dịch/), { target: { value: ' TX1 ' } })
  fireEvent.click(screen.getByText('Đồng ý'))
  expect(api.post).not.toHaveBeenCalled()
  fireEvent.change(amount, { target: { value: '250000' } })
  fireEvent.click(screen.getByText('Đồng ý'))
  await screen.findByText('Bắt đầu chuẩn bị')
  expect(api.post).toHaveBeenCalledWith('/artisan/orders/abc/payment', {
    receivedAmount: '250000.00',
    reference: 'TX1',
  })
  expect(screen.queryByText('Hủy đơn')).toBeNull()
})

it('chỉ thu COD sau giao hàng và không cho xử lý lại đơn đã hủy', () => {
  expect(availableActions(order, true)).toEqual(['confirm', 'cancel'])
  expect(availableActions({ ...order, status: 'CONFIRMED' }, true)).toEqual(['process', 'cancel'])
  expect(availableActions({ ...order, status: 'PROCESSING' }, true)).toEqual(['ship'])
  expect(availableActions({ ...order, status: 'SHIPPING' }, true)).toEqual(['deliver'])
  expect(availableActions({ ...order, status: 'DELIVERED' }, true)).toEqual(['payment'])
  expect(availableActions({ ...order, status: 'CANCELLED' }, true)).toEqual([])
  expect(availableActions({ ...order, expiresAt: '2020-01-01' }, true)).not.toContain('confirm')
  expect(availableActions({ ...order, paymentStatus: 'REFUNDED' }, true)).toEqual([])
  expect(normalizeAmount('250.000')).toBeNull()
  expect(normalizeAmount('125,5')).toBe('125.50')
})
