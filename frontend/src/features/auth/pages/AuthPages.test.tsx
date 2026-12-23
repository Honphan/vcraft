import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { PublicLayout } from '@/layouts/PublicLayout'
import { useAuthStore } from '@/stores/auth.store'
import { UserRole, UserStatus } from '@/types/enums'
import { authApi } from '../api'
import LoginPage from './LoginPage'
import RegisterPage from './RegisterPage'

function renderAuthRouter(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Trang chủ công khai</p> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/buyer/rfqs/new', element: <p>Tạo RFQ mới</p> },
      { path: '/artisan', element: <p>Cổng nghệ nhân</p> },
      { path: '/admin', element: <p>Cổng ban quản lý</p> },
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

function renderWithPublicLayout(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <p>Trang chủ mẫu</p> },
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterPage /> },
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

describe('Auth Pages (Login & Register)', () => {
  it('chuyển qua lại giữa Đăng nhập và Đăng ký giữ nguyên tham số redirect', () => {
    const { router } = renderAuthRouter('/login?redirect=%2Fbuyer%2Frfqs%2Fnew')

    expect(screen.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Chuyển đổi đăng nhập và đăng ký' })
    fireEvent.click(within(nav).getByRole('link', { name: 'Đăng ký' }))
    expect(router.state.location.pathname).toBe('/register')
    expect(router.state.location.search).toBe('?redirect=%2Fbuyer%2Frfqs%2Fnew')
    expect(screen.getByRole('heading', { name: 'Tạo tài khoản mới' })).toBeInTheDocument()

    const navAfter = screen.getByRole('navigation', { name: 'Chuyển đổi đăng nhập và đăng ký' })
    fireEvent.click(within(navAfter).getByRole('link', { name: 'Đăng nhập' }))
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('?redirect=%2Fbuyer%2Frfqs%2Fnew')
  })

  it('bật/tắt hiển thị mật khẩu hoạt động đúng', () => {
    renderAuthRouter('/login')

    const passwordInput = screen.getByLabelText('Mật khẩu') as HTMLInputElement
    expect(passwordInput.type).toBe('password')

    fireEvent.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }))
    expect(passwordInput.type).toBe('text')

    fireEvent.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }))
    expect(passwordInput.type).toBe('password')
  })

  it('đổi vai trò trên màn Đăng ký hiển thị mô tả tương ứng và validate form trống', async () => {
    renderAuthRouter('/register')

    expect(screen.getByText(/doanh nghiệp và trường học/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /Nghệ nhân/i }))
    expect(screen.getByText(/Ban Quản lý sẽ xác minh/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký' }))
    expect(await screen.findByText('Họ tên tối thiểu 2 ký tự')).toBeInTheDocument()
    expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument()
    expect(screen.getByText('Mật khẩu tối thiểu 8 ký tự')).toBeInTheDocument()
  })

  it('ẩn footer ở /login và /register nhưng vẫn hiển thị ở trang công khai khác', () => {
    renderWithPublicLayout('/login')
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Chuyển đổi đăng nhập và đăng ký' })
    fireEvent.click(within(nav).getByRole('link', { name: 'Đăng ký' }))
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()

    const homeLinks = screen.getAllByRole('link', { name: 'Trang chủ' })
    fireEvent.click(homeLinks[0])
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('đăng nhập BUYER không có redirect thì về Trang chủ (/), có redirect thì về đúng trang yêu cầu', async () => {
    const loginSpy = vi.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'token-1',
      refreshToken: 'refresh-1',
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
    })

    const first = renderAuthRouter('/login')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'buyer@vcraft.vn' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Vcraft@123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    await waitFor(() => {
      expect(first.router.state.location.pathname).toBe('/')
    })
    first.unmount()

    const second = renderAuthRouter('/login?redirect=%2Fbuyer%2Frfqs%2Fnew')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'buyer@vcraft.vn' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Vcraft@123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    await waitFor(() => {
      expect(second.router.state.location.pathname).toBe('/buyer/rfqs/new')
    })

    loginSpy.mockRestore()
    useAuthStore.getState().clear()
  })

  it('đăng nhập ARTISAN và ADMIN vẫn điều hướng vào đúng cổng quản trị', async () => {
    const loginSpy = vi.spyOn(authApi, 'login').mockResolvedValueOnce({
      accessToken: 'token-a',
      refreshToken: 'refresh-a',
      user: {
        id: 'u-artisan',
        email: 'nghenhan1@vcraft.vn',
        fullName: 'Nguyễn Văn A',
        role: UserRole.ARTISAN,
        status: UserStatus.ACTIVE,
        mustChangePassword: false,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
    })

    const first = renderAuthRouter('/login')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'nghenhan1@vcraft.vn' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Vcraft@123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    await waitFor(() => {
      expect(first.router.state.location.pathname).toBe('/artisan')
    })
    first.unmount()

    loginSpy.mockResolvedValueOnce({
      accessToken: 'token-ad',
      refreshToken: 'refresh-ad',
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
    })

    const second = renderAuthRouter('/login')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@vcraft.vn' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Vcraft@123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    await waitFor(() => {
      expect(second.router.state.location.pathname).toBe('/admin')
    })

    loginSpy.mockRestore()
    useAuthStore.getState().clear()
  })
})
