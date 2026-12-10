import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { PublicLayout } from '@/layouts/PublicLayout'
import LoginPage from './LoginPage'
import RegisterPage from './RegisterPage'

function renderAuthRouter(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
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
})
