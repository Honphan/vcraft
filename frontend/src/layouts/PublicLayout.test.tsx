import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { UserRole, UserStatus } from '@/types/enums'
import { PublicLayout } from './PublicLayout'

function renderLayoutAt(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <p>Trang chủ mẫu</p> },
          { path: 'artworks', element: <p>Bộ sưu tập mẫu</p> },
          { path: 'login', element: <p>Đăng nhập mẫu</p> },
          { path: 'news', element: <p>Tin tức mẫu</p> },
          { path: 'buyer', element: <p>Báo giá Buyer</p> },
          { path: 'buyer/rfqs/new', element: <p>Tạo RFQ</p> },
          { path: 'artisan', element: <p>Tổng quan nghệ nhân</p> },
          { path: 'artisan/invitations', element: <p>Lời mời báo giá nghệ nhân</p> },
          { path: 'admin', element: <p>Quản trị làng nghề</p> },
        ],
      },
    ],
    { initialEntries: [initialEntry] },
  )
  const utils = render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...utils, router }
}

describe('PublicLayout header', () => {
  afterEach(() => {
    useAuthStore.getState().clear()
  })

  it('hiển thị ô tìm kiếm header ở Trang chủ và ẩn ở các trang khác', () => {
    renderLayoutAt('/')
    expect(screen.getByPlaceholderText('Tìm tranh Đông Hồ…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mở tìm kiếm sản phẩm' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('link', { name: 'Bộ sưu tập' })[0])
    expect(screen.queryByPlaceholderText('Tìm tranh Đông Hồ…')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mở tìm kiếm sản phẩm' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Đăng nhập hoặc đăng ký tài khoản' }))
    expect(screen.queryByPlaceholderText('Tìm tranh Đông Hồ…')).not.toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('link', { name: 'Trang chủ' })[0])
    expect(screen.getByPlaceholderText('Tìm tranh Đông Hồ…')).toBeInTheDocument()
  })

  it('đặt biểu tượng Giỏ hàng ở bên trái biểu tượng Đăng nhập / Tài khoản', () => {
    renderLayoutAt('/')
    const cartBtn = screen.getByRole('button', { name: /Mở giỏ hàng/i })
    const loginLink = screen.getByRole('link', { name: 'Đăng nhập hoặc đăng ký tài khoản' })
    expect(cartBtn.compareDocumentPosition(loginLink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

<<<<<<< HEAD
  it('có lối vào tạo RFQ trên menu desktop', () => {
    renderLayoutAt('/')
    expect(screen.getByRole('link', { name: 'Đặt in sỉ' })).toHaveAttribute('href', '/buyer/rfqs/new')
=======
  it('hiển thị trực tiếp mục Báo giá sỉ trên thanh điều hướng chính và mở Menu tài khoản xổ xuống khi đã đăng nhập', () => {
    useAuthStore.setState({
      user: {
        id: 'u-buyer',
        email: 'buyer@vcraft.vn',
        fullName: 'Khách mua sỉ',
        role: UserRole.BUYER,
        status: UserStatus.ACTIVE,
        mustChangePassword: false,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      accessToken: 'tok',
      refreshToken: 'ref',
    })

    const { router } = renderLayoutAt('/')

    // Mục Báo giá sỉ có mặt ngay trên nav chính
    const primaryNav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
    const rfqLink = within(primaryNav).getByRole('link', { name: 'Báo giá sỉ' })
    expect(rfqLink).toHaveAttribute('href', '/buyer')

    // Mở menu tài khoản xổ xuống
    fireEvent.click(screen.getByRole('button', { name: /Mở menu tài khoản Khách mua sỉ/i }))
    const accountMenu = screen.getByRole('menu', { name: 'Lối tắt tài khoản' })
    expect(within(accountMenu).getByRole('menuitem', { name: /Yêu cầu báo giá sỉ/i })).toHaveAttribute(
      'href',
      '/buyer',
    )
    expect(within(accountMenu).getByRole('menuitem', { name: /Tạo yêu cầu báo giá mới/i })).toHaveAttribute(
      'href',
      '/buyer/rfqs/new',
    )

    // Bấm Đăng xuất ngay từ menu
    fireEvent.click(within(accountMenu).getByRole('menuitem', { name: 'Đăng xuất' }))
    expect(useAuthStore.getState().user).toBeNull()
    expect(router.state.location.pathname).toBe('/')
  })

  it('ẩn mục Báo giá sỉ khỏi điều hướng công khai khi đăng nhập bằng tài khoản Admin', () => {
    useAuthStore.setState({
      user: {
        id: 'u-admin',
        email: 'admin@vcraft.vn',
        fullName: 'Ban quản lý',
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        mustChangePassword: false,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      accessToken: 'tok',
      refreshToken: 'ref',
    })

    renderLayoutAt('/')

    const primaryNav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
    expect(within(primaryNav).queryByRole('link', { name: 'Báo giá sỉ' })).not.toBeInTheDocument()

    const footerNav = screen.getByRole('navigation', { name: 'Điều hướng chân trang' })
    expect(within(footerNav).queryByRole('link', { name: 'Báo giá sỉ' })).not.toBeInTheDocument()

    expect(screen.queryByRole('link', { name: 'Gửi yêu cầu đặt in sỉ (RFQ)' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Trang quản trị làng nghề', hidden: true })).toHaveAttribute(
      'href',
      '/admin',
    )
  })

  it('điều hướng mục Báo giá sỉ sang lời mời của nghệ nhân khi đăng nhập bằng tài khoản Artisan', () => {
    useAuthStore.setState({
      user: {
        id: 'u-artisan',
        email: 'artisan@vcraft.vn',
        fullName: 'Nghệ nhân Đông Hồ',
        role: UserRole.ARTISAN,
        status: UserStatus.ACTIVE,
        mustChangePassword: false,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      accessToken: 'tok',
      refreshToken: 'ref',
    })

    renderLayoutAt('/')

    const primaryNav = screen.getByRole('navigation', { name: 'Điều hướng chính' })
    expect(within(primaryNav).getByRole('link', { name: 'Báo giá sỉ' })).toHaveAttribute(
      'href',
      '/artisan/invitations',
    )
    expect(screen.getByRole('link', { name: 'Quản lý xưởng & báo giá', hidden: true })).toHaveAttribute(
      'href',
      '/artisan',
    )
>>>>>>> origin/fix/buyer-nav-flow
  })
})
