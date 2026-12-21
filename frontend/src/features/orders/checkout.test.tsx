import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { api } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth.store'
import { useCartStore } from '@/stores/cart.store'
import type { Artwork, User } from '@/types/api'
import { artworksApi } from '@/features/artworks/api'
import CheckoutPage from './pages/CheckoutPage'
import { checkoutIssue } from './checkout'
import { pendingKey, placeOrder, resumeCheckout } from './checkout-attempt'

const id = '11111111-1111-4111-8111-111111111111'
const art = {
  id,
  title: 'Đám cưới chuột',
  workshopId: 'w',
  workshop: { name: 'Xưởng', approvalStatus: 'APPROVED' },
  status: 'PUBLISHED',
  displayPrice: '100000.00',
  stockQuantity: 2,
  saleEnabled: true,
} as Artwork
const items = [{ artworkId: id, quantity: 2 }]
const result = { data: { id: 'order1', orderCode: 'VC-01' } }
function mount() {
  const client = new QueryClient()
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/buyer/checkout']}>
        <Routes>
          <Route path="/buyer/checkout" element={<CheckoutPage />} />
          <Route path="/buyer/orders/order1" element={<p>Chi tiết đơn mới</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  useCartStore.getState().clear()
  useCartStore.getState().addItem(id, 2)
  useAuthStore.setState({ user: { id: 'buyer', role: 'BUYER', fullName: 'An' } as User })
  vi.spyOn(artworksApi, 'byIds').mockResolvedValue({
    items: [art],
    meta: { totalPages: 1, page: 1, limit: 1, total: 1 },
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.getState().clear()
  useCartStore.getState().clear()
  localStorage.clear()
  sessionStorage.clear()
})
async function fill() {
  await screen.findByText(/230\.000/)
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0901234567' } })
  fireEvent.change(screen.getByLabelText('Địa chỉ giao hàng'), { target: { value: ' Bắc Ninh ' } })
  return screen.getByRole('button', { name: 'Đặt hàng' })
}
it('nhấp hai lần chỉ gửi một POST, đúng dữ liệu và chuyển tới đơn đã tạo', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue(result)
  mount()
  const button = await fill()
  fireEvent.click(screen.getByLabelText('Chuyển khoản ngân hàng'))
  fireEvent.click(button)
  fireEvent.click(button)
  await screen.findByText('Chi tiết đơn mới')
  expect(post).toHaveBeenCalledTimes(1)
  expect(post).toHaveBeenCalledWith(
    '/orders',
    {
      receiverName: 'An',
      receiverPhone: '0901234567',
      deliveryAddress: 'Bắc Ninh',
      paymentMethod: 'BANK_TRANSFER',
      items,
    },
    expect.objectContaining({ headers: { 'Idempotency-Key': expect.any(String) } }),
  )
  expect(useCartStore.getState().items).toEqual([])
  expect(pendingKey('buyer')).toBeNull()
})
it('mất phản hồi, tải lại và gửi lại đúng khóa dù hết kho, giữ tranh mới thêm', async () => {
  const post = vi.spyOn(api, 'post').mockRejectedValueOnce(new Error('Mất kết nối')).mockResolvedValueOnce(result)
  const view = mount()
  fireEvent.click(await fill())
  await screen.findByText('Mất kết nối')
  expect(useCartStore.getState().items).toEqual(items)
  expect(resumeCheckout('buyer')?.body.paymentMethod).toBe('COD')
  expect(resumeCheckout('other')).toBeNull()
  view.unmount()
  vi.mocked(artworksApi.byIds).mockClear().mockRejectedValue(new Error('Hết hàng'))
  useCartStore.getState().addItem('new', 1)
  mount()
  fireEvent.click(screen.getByText('Gửi lại yêu cầu'))
  await screen.findByText('Chi tiết đơn mới')
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
  expect(artworksApi.byIds).not.toHaveBeenCalled()
  expect(useCartStore.getState().items).toEqual([{ artworkId: 'new', quantity: 1 }])
  expect(resumeCheckout('buyer')).toBeNull()
})
it('backend từ chối vì hết hàng thì giữ giỏ, bỏ khóa và kiểm tra lại kho', async () => {
  vi.spyOn(api, 'post').mockRejectedValue({
    isAxiosError: true,
    response: { status: 409, data: { code: 'OUT_OF_STOCK', message: 'Hết tranh' } },
  })
  mount()
  const button = await fill()
  vi.mocked(artworksApi.byIds).mockResolvedValue({
    items: [{ ...art, stockQuantity: 1 }],
    meta: { page: 1, totalPages: 1, total: 1, limit: 1 },
  })
  fireEvent.click(button)
  await screen.findByText('Hết tranh')
  await waitFor(() => expect(button).toBeDisabled())
  expect(useCartStore.getState().items).toEqual(items)
  expect(pendingKey('buyer')).toBeNull()
})
it('chặn tab có giỏ cũ và giữ nguyên khóa khi chưa rõ kết quả ở tab đầu', async () => {
  const post = vi.spyOn(api, 'post').mockRejectedValue(new Error('Timeout'))
  const body = {
    receiverName: 'An',
    receiverPhone: '0901234567',
    deliveryAddress: 'Bắc Ninh',
    paymentMethod: 'COD',
    items,
  } as const
  await expect(placeOrder('buyer', body, null)).rejects.toThrow('Timeout')
  const key = pendingKey('buyer')
  sessionStorage.clear()
  await expect(placeOrder('buyer', body, null)).rejects.toThrow('Phiên đặt hàng đã thay đổi')
  expect(pendingKey('buyer')).toBe(key)
  expect(post).toHaveBeenCalledTimes(1)
  mount()
  expect(await screen.findByText('Gửi lại yêu cầu')).toBeDisabled()
})

it('chặn nhiều xưởng, quá số mẫu, thiếu tồn kho và tranh không còn đủ điều kiện', () => {
  expect(checkoutIssue(items, [art])).toBe('')
  expect(checkoutIssue(items, [{ ...art, stockQuantity: 1 }])).toBeTruthy()
  expect(checkoutIssue(items, [{ ...art, saleEnabled: false }])).toBeTruthy()
  expect(
    checkoutIssue([...items, { artworkId: 'b', quantity: 1 }], [art, { ...art, id: 'b', workshopId: 'b' }]),
  ).toContain('một xưởng')
  expect(checkoutIssue(Array(21).fill(items[0]), [art])).toContain('20')
})
