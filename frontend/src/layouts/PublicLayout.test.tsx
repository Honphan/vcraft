import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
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

describe('PublicLayout header', () => {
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

  it('có lối vào tạo RFQ trên menu desktop', () => {
    renderLayoutAt('/')
    expect(screen.getByRole('link', { name: 'Đặt in sỉ' })).toHaveAttribute('href', '/buyer/rfqs/new')
  })
})
