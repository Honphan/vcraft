import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { artworksApi } from '@/features/artworks/api'
import { useCartStore } from '@/stores/cart.store'
import { CartDrawer } from './CartDrawer'
import { SHOWCASE_ARTWORKS } from '@/data/dongHoShowcase'
import { toast } from 'sonner'

const UUID_1 = '11111111-1111-4111-8111-111111111111'
const UUID_2 = '22222222-2222-4222-8222-222222222222'
const UUID_DELETED = '33333333-3333-4333-8333-333333333333'

function renderDrawer() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/', element: <CartDrawer /> },
      { path: '/buyer/rfqs/new', element: <p>RFQ Page</p> },
      { path: '/artworks', element: <p>Artworks</p> },
      { path: '/artworks/:slug', element: <p>Artwork Detail</p> },
    ],
    { initialEntries: ['/'] },
  )
  const utils = render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...utils, router }
}

describe('CartDrawer', () => {
  beforeEach(() => {
    useCartStore.getState().clear()
    useCartStore.getState().closeCart()
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('hiển thị giá mới từ API, cảnh báo tranh đã xóa và giữ đủ các tranh khi chuyển sang RFQ', async () => {
    vi.spyOn(artworksApi, 'byIds').mockResolvedValue({
      items: [
        {
          id: UUID_1,
          workshopId: 'ws-01',
          slug: 'dam-cuoi-chuot',
          title: 'Đám cưới chuột',
          theme: 'Châm biếm & Phê phán',
          story: null,
          paperType: null,
          technique: null,
          displayPrice: '510000.00',
          saleEnabled: false,
          stockQuantity: 0,
          coverUrl: null,
          status: 'PUBLISHED',
          createdAt: '2026-11-01T00:00:00Z',
          updatedAt: '2026-11-01T00:00:00Z',
        },
        {
          id: UUID_2,
          workshopId: 'ws-02',
          slug: 'ga-dai-cat',
          title: 'Gà Đại Cát',
          theme: 'Chúc tụng',
          story: null,
          paperType: null,
          technique: null,
          displayPrice: '450000.00',
          saleEnabled: false,
          stockQuantity: 0,
          coverUrl: null,
          status: 'PUBLISHED',
          createdAt: '2026-11-01T00:00:00Z',
          updatedAt: '2026-11-01T00:00:00Z',
        },
      ],
      meta: { page: 1, limit: 3, total: 2, totalPages: 1 },
    })

    useCartStore.getState().addItem(UUID_1, 2)
    useCartStore.getState().addItem(UUID_2, 3)
    useCartStore.getState().addItem(UUID_DELETED, 1)
    useCartStore.getState().openCart()

    const { router } = renderDrawer()

    expect(await screen.findByText('Đám cưới chuột')).toBeInTheDocument()
    expect(screen.getByText('Gà Đại Cát')).toBeInTheDocument()
    expect(screen.getByText(/không còn trưng bày/i)).toBeInTheDocument()
    // Giá cập nhật: 510.000 * 2 = 1.020.000 đ
    expect(screen.getByText(/1\.020\.000/)).toBeInTheDocument()

    // Dọn tranh đã xóa khỏi giỏ
    fireEvent.click(screen.getByRole('button', { name: /Xóa khỏi giỏ/i }))
    expect(useCartStore.getState().items.some((i) => i.artworkId === UUID_DELETED)).toBe(false)

    // Chuyển sang RFQ giữ cả 2 tranh còn lại
    fireEvent.click(screen.getByRole('button', { name: /Tạo yêu cầu báo giá \(2 mẫu tranh\)/i }))
    expect(router.state.location.pathname).toBe('/buyer/rfqs/new')
    expect(router.state.location.search).toBe(
      `?items=${encodeURIComponent(`${UUID_1}:2,${UUID_2}:3`)}`,
    )
  })

  it('không cho mua trực tiếp tranh chưa mở bán nhưng vẫn cho tạo RFQ', async () => {
    vi.spyOn(artworksApi, 'byIds').mockResolvedValue({
      items: [{ ...SHOWCASE_ARTWORKS[0], id: UUID_1, saleEnabled: false, stockQuantity: 10 }],
      meta: { page: 1, limit: 1, total: 1, totalPages: 1 },
    })
    useCartStore.getState().addItem(UUID_1, 2)
    useCartStore.getState().openCart()
    renderDrawer()
    expect(await screen.findByText(/Chưa thể mua trực tiếp/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tiến hành đặt mua/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Tạo yêu cầu báo giá/ })).toBeEnabled()
  })

  it('giữ giỏ và không báo đơn thành công khi Orders chưa triển khai', async () => {
    const info = vi.spyOn(toast, 'info')
    vi.spyOn(artworksApi, 'byIds').mockResolvedValue({
      items: [
        {
          ...SHOWCASE_ARTWORKS[0],
          id: UUID_1,
          saleEnabled: true,
          stockQuantity: 10,
          workshop: { id: 'ws', slug: 'xuong', name: 'Xưởng', approvalStatus: 'APPROVED' },
        },
      ],
      meta: { page: 1, limit: 1, total: 1, totalPages: 1 },
    })
    useCartStore.getState().addItem(UUID_1, 2)
    useCartStore.getState().openCart()
    renderDrawer()
    expect(await screen.findByText('Còn 10 tranh')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Tiến hành đặt mua/ }))
    expect(info).toHaveBeenCalledWith(
      'Đặt mua trực tiếp chưa sẵn sàng. Bạn có thể gửi yêu cầu báo giá.',
    )
    expect(useCartStore.getState().items).toEqual([{ artworkId: UUID_1, quantity: 2 }])
    expect(screen.queryByText(/MÃ ĐƠN/)).not.toBeInTheDocument()
  })
})
