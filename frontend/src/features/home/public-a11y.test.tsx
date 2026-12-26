import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ImageGallery } from '@/components/common/ImageGallery'
import { artworksApi } from '@/features/artworks/api'
import ArtworkListPage from '@/features/artworks/pages/ArtworkListPage'
import VillageMapPage from '@/features/map/pages/VillageMapPage'
import { newsApi } from '@/features/news/api'
import NewsDetailPage from '@/features/news/pages/NewsDetailPage'
import NewsListPage from '@/features/news/pages/NewsListPage'
import { traceabilityApi } from '@/features/traceability/api'
import TraceLandingPage from '@/features/traceability/pages/TraceLandingPage'
import TraceLookupPage from '@/features/traceability/pages/TraceLookupPage'
import { workshopsApi } from '@/features/workshops/api'
import WorkshopDetailPage from '@/features/workshops/pages/WorkshopDetailPage'
import WorkshopListPage from '@/features/workshops/pages/WorkshopListPage'
import { PublicLayout } from '@/layouts/PublicLayout'
import { NguSacSection } from './components/NguSacSection'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'

const notFound = new AxiosError('fail', undefined, undefined, undefined, {
  status: 404,
  data: { message: 'Không tìm thấy lô sản phẩm' },
} as AxiosResponse)

function renderPublicRoute(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'artworks', element: <ArtworkListPage /> },
          { path: 'workshops', element: <WorkshopListPage /> },
          { path: 'workshops/:slug', element: <WorkshopDetailPage /> },
          { path: 'map', element: <VillageMapPage /> },
          { path: 'news', element: <NewsListPage /> },
          { path: 'news/:slug', element: <NewsDetailPage /> },
          { path: 'trace', element: <TraceLookupPage /> },
          { path: 'trace/:batchCode', element: <TraceLandingPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
    { initialEntries: [initialEntry] },
  )
  return render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

function assertPageAccessibilityBasics(container: HTMLElement) {
  // Skip-link phải tồn tại và trỏ đúng tới phần tử #main-content có thật trên DOM
  const skipLink = container.querySelector('a.skip-link[href="#main-content"]')
  expect(skipLink).not.toBeNull()
  expect(container.querySelector('#main-content')).not.toBeNull()

  // Mỗi trang công khai có đủ landmark cơ bản và đúng 1 thẻ h1
  expect(container.querySelector('header')).not.toBeNull()
  expect(container.querySelector('main')).not.toBeNull()
  expect(container.querySelector('footer')).not.toBeNull()
  expect(container.querySelectorAll('h1').length).toBe(1)

  // Mọi thẻ <img> đều phải khai báo thuộc tính alt (có thể rỗng với icon trang trí)
  const images = Array.from(container.querySelectorAll('img'))
  for (const img of images) {
    expect(img.hasAttribute('alt')).toBe(true)
  }
}

describe('Accessibility & cấu trúc 6 cụm trang công khai (DH-028 / DH-034)', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    vi.spyOn(artworksApi, 'list').mockRejectedValue(new Error('offline'))
    vi.spyOn(artworksApi, 'bySlug').mockRejectedValue(new Error('offline'))
    vi.spyOn(workshopsApi, 'list').mockRejectedValue(new Error('offline'))
    vi.spyOn(workshopsApi, 'mapPins').mockRejectedValue(new Error('offline'))
    vi.spyOn(workshopsApi, 'bySlug').mockRejectedValue(new Error('offline'))
    vi.spyOn(newsApi, 'list').mockRejectedValue(new Error('offline'))
    vi.spyOn(newsApi, 'bySlug').mockRejectedValue(new Error('offline'))
    vi.spyOn(traceabilityApi, 'trace').mockRejectedValue(notFound)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    '/',
    '/artworks',
    '/workshops',
    '/workshops/xuong-nguyen-dang',
    '/map',
    '/news',
    '/news/trien-lam-tranh-tet-dong-ho-2026',
    '/trace',
    '/trace/KHONG-TON-TAI',
    '/duong-dan-khong-ton-tai',
  ])('trang %s đủ skip-link, landmark, đúng 1 thẻ h1 và mọi ảnh đều có thuộc tính alt', async (route) => {
    const { container } = renderPublicRoute(route)

    await waitFor(() => {
      expect(container.querySelector('#main-content')).not.toBeNull()
    })

    assertPageAccessibilityBasics(container)
  })

  it('hỗ trợ điều hướng bàn phím (ArrowRight/ArrowLeft/Home/End) trong radiogroup Ngũ Sắc', () => {
    render(<NguSacSection />)

    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(5)
    // Mặc định chọn Sắc Đỏ (index 2)
    expect(radios[2]).toHaveAttribute('aria-checked', 'true')
    expect(radios[2]).toHaveAttribute('tabindex', '0')
    expect(radios[0]).toHaveAttribute('tabindex', '-1')

    radios[2].focus()
    fireEvent.keyDown(radios[2], { key: 'ArrowRight' })
    expect(radios[3]).toHaveAttribute('aria-checked', 'true')
    expect(document.activeElement).toBe(radios[3])

    fireEvent.keyDown(radios[3], { key: 'End' })
    expect(radios[4]).toHaveAttribute('aria-checked', 'true')
    expect(document.activeElement).toBe(radios[4])

    fireEvent.keyDown(radios[4], { key: 'Home' })
    expect(radios[0]).toHaveAttribute('aria-checked', 'true')
    expect(document.activeElement).toBe(radios[0])
  })

  it('ImageGallery cập nhật aria-pressed khi chọn ảnh và mô tả alt rõ ràng', () => {
    render(
      <ImageGallery
        title="Xưởng Nguyễn Đăng"
        images={[
          { id: '1', url: '/img1.webp', alt: 'Sân phơi tranh', sortOrder: 0 },
          { id: '2', url: '/img2.webp', alt: 'Bộ ván khắc cổ', sortOrder: 1 },
        ]}
      />,
    )

    const btn1 = screen.getByRole('button', { name: /Xem ảnh 1 của Xưởng Nguyễn Đăng/i })
    const btn2 = screen.getByRole('button', { name: /Xem ảnh 2 của Xưởng Nguyễn Đăng/i })
    expect(btn1).toHaveAttribute('aria-pressed', 'true')
    expect(btn2).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(btn2)
    expect(btn1).toHaveAttribute('aria-pressed', 'false')
    expect(btn2).toHaveAttribute('aria-pressed', 'true')
  })

  it('ImageGallery ở chế độ expandable mở hộp thoại xem toàn bộ tranh, chuyển ảnh và phóng to/đóng được', () => {
    render(
      <ImageGallery
        title="Gà Đại Cát"
        fit="contain"
        expandable
        images={[
          { id: '1', url: '/ga-1.webp', alt: 'Toàn cảnh tranh Gà Đại Cát', sortOrder: 0 },
          { id: '2', url: '/ga-2.webp', alt: 'Chi tiết nét khắc chữ Đại Cát', sortOrder: 1 },
        ]}
      />,
    )

    // Bấm vào tranh để mở chế độ xem toàn bộ
    fireEvent.click(screen.getByRole('button', { name: /Xem toàn bộ ảnh Toàn cảnh tranh Gà Đại Cát/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Ảnh 1 / 2')).toBeInTheDocument()

    // Chuyển ảnh tiếp theo bằng nút
    fireEvent.click(screen.getByRole('button', { name: 'Ảnh tiếp theo' }))
    expect(screen.getByText('Ảnh 2 / 2')).toBeInTheDocument()

    // Phóng to rồi thu về vừa khung
    const zoomBtn = screen.getByRole('button', { name: /Phóng to chi tiết tranh/i })
    fireEvent.click(zoomBtn)
    expect(screen.getByRole('button', { name: /Thu ảnh vừa khung màn hình/i })).toHaveAttribute('aria-pressed', 'true')

    // Đóng hộp thoại
    fireEvent.click(screen.getByRole('button', { name: 'Đóng xem toàn bộ tranh' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('TraceLandingPage hiển thị trạng thái lỗi thân thiện kèm liên kết điều hướng lại khi sai mã QR', async () => {
    renderPublicRoute('/trace/MA-KHONG-HOP-LE')

    expect(await screen.findByRole('heading', { name: /Không tìm thấy nhật ký lô tranh/i })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Quay về trang chủ/i })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: /Khám phá bộ sưu tập tranh/i })).toHaveAttribute('href', '/artworks')
  })

  it.each(['/artworks', '/workshops', '/map', '/news'])(
    'trang %s báo lỗi và tải lại được khi API lỗi, không hiện dữ liệu mẫu',
    async (route) => {
      const { container } = renderPublicRoute(route)
      expect(await screen.findByRole('alert')).toBeInTheDocument()
      const api = { '/artworks': artworksApi.list, '/workshops': workshopsApi.list, '/map': workshopsApi.mapPins, '/news': newsApi.list }[route]!
      const before = vi.mocked(api).mock.calls.length
      fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
      await waitFor(() => expect(vi.mocked(api).mock.calls.length).toBeGreaterThan(before))
      expect(container.querySelector('a[href^="/trace/"]')).toBeNull()
    },
  )

  it('phân biệt xưởng không tồn tại với lỗi máy chủ', async () => {
    const { unmount } = renderPublicRoute('/workshops/xuong-a')
    expect(await screen.findByRole('heading', { level: 1, name: 'Chưa tải được dữ liệu' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    unmount()

    vi.mocked(workshopsApi.bySlug).mockRejectedValue(notFound)
    renderPublicRoute('/workshops/xuong-a')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy xưởng tranh' })).toBeInTheDocument()
    expect(document.title).toContain('Không tìm thấy xưởng tranh')
  })
})
