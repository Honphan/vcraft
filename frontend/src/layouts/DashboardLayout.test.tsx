import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { ClipboardList } from 'lucide-react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { UserRole, UserStatus } from '@/types/enums'
import { DashboardLayout } from './DashboardLayout'

function renderDashboard() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Trang chủ triển lãm</p> },
      { path: '/login', element: <p>Trang đăng nhập</p> },
      {
        path: '/buyer',
        element: (
          <DashboardLayout
            nav={[{ to: '/buyer', label: 'Yêu cầu báo giá', icon: ClipboardList, end: true }]}
          />
        ),
        children: [{ index: true, element: <p>Danh sách báo giá</p> }],
      },
    ],
    { initialEntries: ['/buyer'] },
  )
  const utils = render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...utils, router }
}

describe('DashboardLayout', () => {
  beforeEach(() => {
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
  })

  afterEach(() => {
    useAuthStore.getState().clear()
  })

  it('hiển thị thông tin người dùng, menu điều hướng và logo quay về trang chủ', () => {
    const { router } = renderDashboard()

    expect(screen.getByText('Khách mua sỉ')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Về trang chủ/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: /Làng Tranh Đông Hồ/i }))
    expect(router.state.location.pathname).toBe('/')
  })

  it('đăng xuất từ Dashboard xoá phiên và điều hướng sang /login', () => {
    const { router } = renderDashboard()

    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(useAuthStore.getState().user).toBeNull()
    expect(router.state.location.pathname).toBe('/login')
  })
})
