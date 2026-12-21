import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { CartDrawer } from '@/components/common/CartDrawer'
import { authApi } from '@/features/auth/api'
import { api } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth.store'
import { useCartStore } from '@/stores/cart.store'
import CheckoutPage from './pages/CheckoutPage'
import OrderDetailPage from './pages/OrderDetailPage'

// Launched by the PostgreSQL suite with a loopback server and disposable accounts.
const raw = (globalThis as typeof globalThis & {
  process?: { env: { ORDERS_TEST_UI_FIXTURE?: string } }
}).process?.env.ORDERS_TEST_UI_FIXTURE
it.runIf(!!raw)(
  'recovers a committed checkout after losing its response and records COD through the artisan UI',
  async () => {
    const fixture = JSON.parse(raw!) as {
      api: string
      buyer: string
      artisan: string
      password: string
      artwork: string
    }
    expect(fixture.api).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/api$/)
    const original = api.defaults.baseURL
    api.defaults.baseURL = fixture.api
    const login = async (id: string) =>
      useAuthStore
        .getState()
        .setSession(await authApi.login({ email: id + '@orders-test.invalid', password: fixture.password }))
    const responses: { id: string; status: number; key: string }[] = []
    const interceptor = api.interceptors.response.use((response) => {
      if (response.config.method === 'post' && response.config.url === '/orders') {
        responses.push({
          id: response.data.id,
          status: response.status,
          key: String(response.config.headers.get('Idempotency-Key')),
        })
        if (responses.length === 1) throw new Error('Mất phản hồi sau khi tạo đơn')
      }
      return response
    })
    function mount(path: string) {
      return render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/" element={<CartDrawer />} />
              <Route path="/buyer/checkout" element={<CheckoutPage />} />
              <Route path="/:role/orders/:id" element={<OrderDetailPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      )
    }
    const button = (name: string) => screen.findByRole('button', { name }, { timeout: 4000 })
    try {
      await login(fixture.buyer)
      useCartStore.getState().addItem(fixture.artwork, 2)
      useCartStore.getState().openCart()
      const view = mount('/')
      const buy = await button('Tiến hành đặt mua')
      await waitFor(() => expect(buy).toBeEnabled())
      fireEvent.click(buy)
      fireEvent.change(await screen.findByLabelText('Số điện thoại'), { target: { value: '0900000000' } })
      fireEvent.change(screen.getByLabelText('Địa chỉ giao hàng'), { target: { value: 'Bắc Ninh' } })
      const order = await button('Đặt hàng')
      await waitFor(() => expect(order).toBeEnabled())
      fireEvent.click(order)
      await screen.findByText('Mất phản hồi sau khi tạo đơn')
      expect(useCartStore.getState().items).toHaveLength(1)
      view.unmount()
      const retry = mount('/buyer/checkout')
      fireEvent.click(await button('Gửi lại yêu cầu'))
      await button('Hủy đơn')
      expect(responses.map((r) => r.status)).toEqual([201, 200])
      expect(responses[1].id).toBe(responses[0].id)
      expect(responses[1].key).toBe(responses[0].key)
      expect(useCartStore.getState().items).toEqual([])
      retry.unmount()
      await login(fixture.artisan)
      const seller = mount('/artisan/orders/' + responses[0].id)
      for (const name of [
        'Xác nhận đơn',
        'Bắt đầu chuẩn bị',
        'Bắt đầu giao hàng',
        'Xác nhận đã giao',
        'Xác nhận thanh toán',
      ]) {
        fireEvent.click(await button(name))
        if (name === 'Xác nhận thanh toán')
          fireEvent.change(screen.getByLabelText(/Số tiền thực nhận/), { target: { value: '530000' } })
        fireEvent.click(await button('Đồng ý'))
      }
      await screen.findByText('Đã thanh toán')
      seller.unmount()
    } finally {
      api.interceptors.response.eject(interceptor)
      api.defaults.baseURL = original
      useAuthStore.getState().clear()
      useCartStore.getState().clear()
    }
  },
  25000,
)
