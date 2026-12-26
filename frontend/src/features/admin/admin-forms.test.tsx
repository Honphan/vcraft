import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { newsApi } from '@/features/news/api'
import type { NewsPost, User } from '@/types/api'
import { UserRole, UserStatus } from '@/types/enums'
import { adminUsersApi } from './api'
import NewsManagePage from './pages/NewsManagePage'
import UsersPage from './pages/UsersPage'

const mockPost: NewsPost = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'lich-hoi-lang-tranh-dong-ho',
  title: 'Lịch hội làng tranh Đông Hồ',
  body: 'Hội làng mở cửa từ mùng 14 tháng 3 âm lịch tại đình làng Đông Hồ.',
  coverUrl: null,
  isPublished: true,
  publishedAt: '2026-12-10T00:00:00Z',
  createdAt: '2026-12-09T00:00:00Z',
}

const mockUser: User = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'nghenhan1@vcraft.vn',
  fullName: 'Nguyễn Đăng Chế',
  role: UserRole.ARTISAN,
  status: UserStatus.ACTIVE,
  mustChangePassword: false,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
}

function renderAdminPage(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/admin/news', element: <NewsManagePage /> },
      { path: '/admin/users', element: <UsersPage /> },
    ],
    { initialEntries: [initialEntry] },
  )
  return render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('Quản trị Ban quản lý (Tin tức & Tài khoản)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('cho phép soạn tin mới, sửa bài tin, đổi trạng thái đăng và xoá bài tin', async () => {
    vi.spyOn(newsApi, 'adminList').mockResolvedValue({
      items: [mockPost],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    })
    const createSpy = vi.spyOn(newsApi, 'create').mockResolvedValue({
      ...mockPost,
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Cập nhật giá giấy dó tháng 12',
    })
    const updateSpy = vi.spyOn(newsApi, 'update').mockResolvedValue(mockPost)
    const removeSpy = vi.spyOn(newsApi, 'remove').mockResolvedValue({} as never)

    renderAdminPage('/admin/news')
    expect(await screen.findByText('Lịch hội làng tranh Đông Hồ')).toBeInTheDocument()

    // 1. Soạn tin mới
    fireEvent.click(screen.getByRole('button', { name: /Soạn tin mới/i }))
    expect(await screen.findByRole('heading', { name: /Soạn tin tức cộng đồng/i })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Tiêu đề bài tin/i), {
      target: { value: 'Cập nhật giá giấy dó tháng 12' },
    })
    fireEvent.change(screen.getByLabelText(/Nội dung/i), {
      target: { value: 'Nguồn giấy dó từ Bắc Ninh ổn định, giá giữ nguyên trong quý 4.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Lưu bài tin/i }))

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        title: 'Cập nhật giá giấy dó tháng 12',
        body: 'Nguồn giấy dó từ Bắc Ninh ổn định, giá giữ nguyên trong quý 4.',
        isPublished: true,
      })
    })

    // 2. Chỉnh sửa bài tin có sẵn
    fireEvent.click(screen.getByRole('button', { name: /^Sửa$/i }))
    expect(await screen.findByRole('heading', { name: /Chỉnh sửa tin tức/i })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Tiêu đề bài tin/i), {
      target: { value: 'Lịch hội làng tranh Đông Hồ 2027' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/i }))

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(mockPost.id, {
        title: 'Lịch hội làng tranh Đông Hồ 2027',
        body: mockPost.body,
        isPublished: true,
      })
    })

    // 3. Xoá bài tin (2 bước)
    fireEvent.click(screen.getByRole('button', { name: /Xoá bài tin/i }))
    expect(removeSpy).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: /Xác nhận xoá/i }))
    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith(mockPost.id)
    })
  })

  describe('ảnh bìa bài tin', () => {
    const cover = new File(['anh'], 'bia.webp', { type: 'image/webp' })
    const pickCover = () =>
      fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [cover] } })

    beforeEach(() => {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cover')
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    })

    function mockList(post: NewsPost) {
      vi.spyOn(newsApi, 'adminList').mockResolvedValue({
        items: [post],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      })
    }

    it('soạn tin kèm ảnh bìa, tải ảnh lỗi vẫn đóng hộp thoại để không tạo bài trùng', async () => {
      mockList(mockPost)
      const createSpy = vi.spyOn(newsApi, 'create').mockResolvedValue({ ...mockPost, id: 'tin-moi' })
      const coverSpy = vi.spyOn(newsApi, 'setCover').mockRejectedValue(new Error('offline'))

      renderAdminPage('/admin/news')
      fireEvent.click(await screen.findByRole('button', { name: /Soạn tin mới/i }))
      fireEvent.change(screen.getByLabelText(/Tiêu đề bài tin/i), { target: { value: 'Tin có ảnh bìa' } })
      fireEvent.change(screen.getByLabelText(/Nội dung/i), { target: { value: 'Nội dung đủ mười ký tự' } })
      pickCover()
      expect(screen.getByAltText('bia.webp')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /Lưu bài tin/i }))

      await waitFor(() => expect(coverSpy).toHaveBeenCalledWith('tin-moi', cover))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(createSpy).toHaveBeenCalledTimes(1)
    })

    it('sửa bài: bỏ ảnh bìa đang có', async () => {
      mockList({ ...mockPost, coverUrl: '/uploads/news/1/a-large.webp' })
      vi.spyOn(newsApi, 'update').mockResolvedValue(mockPost)
      const removeSpy = vi.spyOn(newsApi, 'removeCover').mockResolvedValue(mockPost)

      renderAdminPage('/admin/news')
      fireEvent.click(await screen.findByRole('button', { name: /^Sửa$/i }))
      expect(screen.getByAltText('Ảnh bìa hiện tại')).toHaveAttribute('src', '/uploads/news/1/a-thumb.webp')
      fireEvent.click(screen.getByRole('button', { name: 'Bỏ ảnh bìa' }))
      fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/i }))

      await waitFor(() => expect(removeSpy).toHaveBeenCalledWith(mockPost.id))
    })

    it('sửa bài: tải ảnh lỗi thì giữ hộp thoại để thử lại', async () => {
      mockList(mockPost)
      vi.spyOn(newsApi, 'update').mockResolvedValue(mockPost)
      const coverSpy = vi.spyOn(newsApi, 'setCover').mockRejectedValue(new Error('offline'))

      renderAdminPage('/admin/news')
      fireEvent.click(await screen.findByRole('button', { name: /^Sửa$/i }))
      pickCover()
      fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/i }))

      await waitFor(() => expect(coverSpy).toHaveBeenCalledWith(mockPost.id, cover))
      await waitFor(() => expect(screen.getByRole('button', { name: /Lưu thay đổi/i })).toBeEnabled())
      expect(screen.getByAltText('bia.webp')).toBeInTheDocument()
    })
  })

  it('cho phép lọc tài khoản, cấp tài khoản hộ nghệ nhân và khoá/kích hoạt tài khoản', async () => {
    const listSpy = vi.spyOn(adminUsersApi, 'list').mockResolvedValue({
      items: [mockUser],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    })
    const createSpy = vi.spyOn(adminUsersApi, 'create').mockResolvedValue({
      ...mockUser,
      id: '44444444-4444-4444-8444-444444444444',
      fullName: 'Nguyễn Hữu Quả',
      email: 'nghenhan3@vcraft.vn',
      mustChangePassword: true,
    })
    const statusSpy = vi.spyOn(adminUsersApi, 'updateStatus').mockResolvedValue({
      ...mockUser,
      status: UserStatus.LOCKED,
    })

    renderAdminPage('/admin/users')
    expect(await screen.findByText('Nguyễn Đăng Chế')).toBeInTheDocument()

    // Lọc theo vai trò
    fireEvent.change(screen.getByLabelText(/Lọc theo vai trò/i), {
      target: { value: UserRole.ARTISAN },
    })
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        q: undefined,
        role: UserRole.ARTISAN,
        status: undefined,
        page: 1,
        limit: 20,
      })
    })

    // Mở dialog cấp tài khoản
    fireEvent.click(screen.getByRole('button', { name: /Cấp tài khoản/i }))
    expect(await screen.findByRole('heading', { name: /Cấp tài khoản mới/i })).toBeInTheDocument()

    // Gửi rỗng -> báo lỗi validate
    fireEvent.click(screen.getByRole('button', { name: /Tạo tài khoản/i }))
    expect(await screen.findByText(/Họ tên tối thiểu 2 ký tự/i)).toBeInTheDocument()
    expect(createSpy).not.toHaveBeenCalled()

    // Điền đủ thông tin & submit
    fireEvent.change(screen.getByLabelText(/Họ và tên/i), { target: { value: 'Nguyễn Hữu Quả' } })
    fireEvent.change(screen.getByLabelText(/Email đăng nhập/i), {
      target: { value: 'nghenhan3@vcraft.vn' },
    })
    fireEvent.change(screen.getByLabelText(/Mật khẩu tạm thời/i), {
      target: { value: 'Vcraft@2026' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Tạo tài khoản/i }))

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        fullName: 'Nguyễn Hữu Quả',
        email: 'nghenhan3@vcraft.vn',
        role: UserRole.ARTISAN,
        temporaryPassword: 'Vcraft@2026',
      })
    })

    // Khoá tài khoản nghệ nhân (phải xác nhận lại)
    fireEvent.click(await screen.findByRole('button', { name: /^Khoá$/i }))
    expect(statusSpy).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'Khoá tài khoản' }))
    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith(mockUser.id, UserStatus.LOCKED)
    })
  })
})
