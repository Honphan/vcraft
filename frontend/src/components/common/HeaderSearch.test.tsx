import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { artworksApi } from '@/features/artworks/api'
import { HeaderSearch } from './HeaderSearch'

function renderSearch() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/', element: <HeaderSearch /> },
      { path: '/artworks', element: <p>Artwork List Route</p> },
      { path: '/artworks/:slug', element: <p>Artwork Detail Route</p> },
    ],
    { initialEntries: ['/'] },
  )
  return render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('HeaderSearch', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('không gọi API khi ô tìm kiếm rỗng, chỉ gọi với q sau debounce', async () => {
    const listSpy = vi.spyOn(artworksApi, 'list').mockResolvedValue({
      items: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          workshopId: 'ws-01',
          slug: 'tranh-ngoai-top-24',
          title: 'Tranh ngoài danh sách 24 bản đầu',
          theme: 'Chúc tụng',
          story: null,
          paperType: 'Giấy điệp',
          technique: null,
          displayPrice: '550000.00',
          saleEnabled: true,
          stockQuantity: 10,
          coverUrl: null,
          status: 'PUBLISHED',
          createdAt: '2026-11-01T00:00:00Z',
          updatedAt: '2026-11-01T00:00:00Z',
        },
      ],
      meta: { page: 1, limit: 5, total: 1, totalPages: 1 },
    })

    renderSearch()
    expect(listSpy).not.toHaveBeenCalled()

    const input = screen.getByRole('searchbox')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'ngoai' } })
    expect(listSpy).not.toHaveBeenCalled()

    expect(
      await screen.findByText('Tranh ngoài danh sách 24 bản đầu', {}, { timeout: 2000 }),
    ).toBeInTheDocument()
    expect(listSpy).toHaveBeenCalledWith({ q: 'ngoai', limit: 5 })
  })

  it('báo chưa tìm được khi API lỗi, không hiện tranh mẫu', async () => {
    vi.spyOn(artworksApi, 'list').mockRejectedValue(new Error('Network offline'))

    renderSearch()
    const input = screen.getByRole('searchbox')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'dam cuoi' } })

    expect(await screen.findByText(/Chưa tìm được/, {}, { timeout: 2000 })).toBeInTheDocument()
    expect(screen.queryByText('Đám cưới chuột')).not.toBeInTheDocument()
  })
})
