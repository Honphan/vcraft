import L from 'leaflet'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import WorkshopApprovalsPage from '@/features/admin/pages/WorkshopApprovalsPage'
import { traceabilityApi } from '@/features/traceability/api'
import TraceLandingPage from '@/features/traceability/pages/TraceLandingPage'
import type { TraceData, Workshop, WorkshopCertificate } from '@/types/api'
import { ArtworkStatus, BatchStatus, StepKind, WorkshopApproval } from '@/types/enums'
import { workshopsApi } from './api'
import WorkshopDetailPage from './pages/WorkshopDetailPage'
import WorkshopListPage from './pages/WorkshopListPage'
import WorkshopProfilePage from './pages/WorkshopProfilePage'

const mockWorkshop: Workshop = {
  id: 'ws-01',
  ownerId: 'owner-01',
  slug: 'xuong-nguyen-dang',
  name: 'Xưởng tranh dòng họ Nguyễn Đăng',
  story: 'Lưu giữ hơn 140 bộ ván khắc gỗ thị cổ.',
  address: 'Xóm Đông Khê, Song Hồ, Bắc Ninh',
  latitude: '21.0568',
  longitude: '106.0778',
  visitingEnabled: true,
  visitingHours: '08:00 – 17:30',
  approvalStatus: WorkshopApproval.APPROVED,
  approvedAt: '2026-10-01T08:00:00Z',
  createdAt: '2026-10-01T08:00:00Z',
  owner: { fullName: 'Nguyễn Đăng Tâm' },
  images: [],
  artworks: [],
}

const certificate = {
  id: 'cert-01',
  name: 'Nghệ nhân ưu tú',
  issuer: 'UBND tỉnh Bắc Ninh',
  issuedOn: '2020-05-01',
  imageUrl: null,
  verifiedAt: '2026-10-02T00:00:00Z',
} as WorkshopCertificate

const mockTrace: TraceData = {
  id: 'batch-01',
  artworkId: 'art-01',
  batchCode: 'DH-2026-001',
  quantity: 30,
  status: BatchStatus.COMPLETED,
  startedAt: '2026-11-01T00:00:00Z',
  completedAt: '2026-11-15T00:00:00Z',
  publicVisible: true,
  createdAt: '2026-11-01T00:00:00Z',
  artwork: {
    id: 'art-01',
    workshopId: 'ws-01',
    slug: 'dam-cuoi-chuot',
    title: 'Đám cưới chuột',
    theme: 'Châm biếm',
    story: null,
    paperType: 'Giấy dó quét điệp',
    technique: 'In chồng 5 bản màu',
    displayPrice: '420000.00',
    saleEnabled: true,
    stockQuantity: 10,
    coverUrl: null,
    status: ArtworkStatus.PUBLISHED,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    images: [],
    workshop: {
      id: 'ws-01',
      slug: 'xuong-nguyen-dang',
      name: 'Xưởng tranh dòng họ Nguyễn Đăng',
      story: 'Lưu giữ hơn 140 bộ ván khắc gỗ thị cổ.',
      address: 'Xóm Đông Khê, Song Hồ, Bắc Ninh',
      latitude: '21.0568',
      longitude: '106.0778',
      owner: { fullName: 'Nguyễn Đăng Tâm' },
    },
  },
  steps: [
    {
      id: 'step-01',
      batchId: 'batch-01',
      kind: StepKind.PAPER_COATING,
      title: 'Quét điệp 2 nước',
      description: 'Quét vỏ điệp bằng chổi lá thông',
      occurredAt: '2026-11-03T00:00:00Z',
      sortOrder: 0,
      images: [],
    },
  ],
}

function renderRoutes(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/workshops', element: <WorkshopListPage /> },
      { path: '/workshops/:slug', element: <WorkshopDetailPage /> },
      { path: '/artisan/profile', element: <WorkshopProfilePage /> },
      { path: '/trace/:batchCode', element: <TraceLandingPage /> },
      { path: '/admin/workshops', element: <WorkshopApprovalsPage /> },
      { path: '/map', element: <p>Village Map</p> },
      { path: '/artworks', element: <p>Artworks</p> },
      { path: '/artworks/:slug', element: <p>Artwork Detail</p> },
      { path: '/buyer/rfqs/new', element: <p>RFQ New</p> },
      { path: '/', element: <p>Home</p> },
    ],
    { initialEntries: [initialEntry] },
  )
  return render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('Xưởng tranh, Chọn tọa độ bản đồ & Trang truy xuất QR', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('điền tọa độ trung tâm làng Đông Hồ vào form Hồ sơ xưởng và lưu thành công', async () => {
    vi.spyOn(workshopsApi, 'mine').mockResolvedValue({
      ...mockWorkshop,
      latitude: null,
      longitude: null,
    })
    const updateSpy = vi.spyOn(workshopsApi, 'updateMine').mockResolvedValue(mockWorkshop)

    renderRoutes('/artisan/profile')

    expect(await screen.findByDisplayValue('Xưởng tranh dòng họ Nguyễn Đăng')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Lấy tọa độ trung tâm làng Đông Hồ/i }))

    expect((screen.getByLabelText(/Vĩ độ/i) as HTMLInputElement).value).toBe('21.0552')
    expect((screen.getByLabelText(/Kinh độ/i) as HTMLInputElement).value).toBe('106.0862')

    fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/i }))

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1)
      expect(updateSpy.mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({
          name: 'Xưởng tranh dòng họ Nguyễn Đăng',
          latitude: 21.0552,
          longitude: 106.0862,
        }),
      )
    })
  })

  it('lọc danh sách xưởng theo trạng thái mở cửa bằng API', async () => {
    const listSpy = vi.spyOn(workshopsApi, 'list').mockResolvedValue({
      items: [
        mockWorkshop,
        {
          ...mockWorkshop,
          id: 'ws-02',
          slug: 'xuong-hen-lich',
          name: 'Xưởng Trần Đình',
          visitingEnabled: false,
        },
      ],
      meta: { page: 1, limit: 24, total: 2, totalPages: 1 },
    })

    renderRoutes('/workshops')
    expect(await screen.findByText('Xưởng tranh dòng họ Nguyễn Đăng')).toBeInTheDocument()
    expect(screen.getByText('Xưởng Trần Đình')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Đón khách tham quan' }))
    await waitFor(() =>
      expect(listSpy).toHaveBeenLastCalledWith(expect.objectContaining({ visiting: 'true', page: 1 })),
    )
  })

  it('hiển thị khối chứng nhận chất lượng làng nghề ở WorkshopDetailPage và nhật ký QR ở TraceLandingPage', async () => {
    vi.spyOn(workshopsApi, 'bySlug').mockResolvedValue({ ...mockWorkshop, certificates: [certificate] })
    vi.spyOn(traceabilityApi, 'trace').mockResolvedValue(mockTrace)

    const { unmount } = renderRoutes('/workshops/xuong-nguyen-dang')
    expect(await screen.findByRole('heading', { name: 'Chứng nhận chất lượng' })).toBeInTheDocument()
    expect(screen.getByText('Nghệ nhân ưu tú')).toBeInTheDocument()
    unmount()

    renderRoutes('/trace/DH-2026-001')
    expect(await screen.findByRole('heading', { name: 'Đám cưới chuột' })).toBeInTheDocument()
    expect(screen.getByText(/Chứng thực nguồn gốc/i)).toBeInTheDocument()
    expect(screen.getByText('DH-2026-001')).toBeInTheDocument()
    expect(screen.getByText('Quét điệp 2 nước')).toBeInTheDocument()
  })

  it('không gọi là chứng thực khi lô mới lên kế hoạch', async () => {
    vi.spyOn(traceabilityApi, 'trace').mockResolvedValue({ ...mockTrace, status: BatchStatus.PLANNED, steps: [] })
    renderRoutes('/trace/DH-2026-001')
    expect(await screen.findByText(/Lô chưa hoàn thành/)).toBeInTheDocument()
    expect(screen.queryByText(/Chứng thực nguồn gốc/i)).not.toBeInTheDocument()
    expect(screen.getByText(/^Dự kiến/)).toBeInTheDocument()
  })

  it('tự cập nhật tâm bản đồ LocationPickerMap khi hồ sơ xưởng tải xong và khi sửa tọa độ', async () => {
    let resolveWorkshop!: (w: Workshop) => void
    vi.spyOn(workshopsApi, 'mine').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveWorkshop = resolve
        }),
    )
    const setViewSpy = vi.spyOn(L.Map.prototype, 'setView')

    renderRoutes('/artisan/profile')

    // Bản đồ khởi tạo ban đầu ở tâm làng Đông Hồ khi hồ sơ chưa tải xong
    await waitFor(() => {
      expect(setViewSpy).toHaveBeenCalled()
    })
    setViewSpy.mockClear()

    // Hồ sơ xưởng tải về với tọa độ nằm xa làng Đông Hồ
    resolveWorkshop({
      ...mockWorkshop,
      latitude: '21.0285',
      longitude: '105.8542',
    })

    expect(await screen.findByDisplayValue('21.0285')).toBeInTheDocument()
    await waitFor(() => {
      expect(setViewSpy).toHaveBeenCalledWith(
        [21.0285, 105.8542],
        expect.any(Number),
        expect.objectContaining({ animate: true }),
      )
    })

    // Khi nghệ nhân nhập tọa độ mới vào form, bản đồ tiếp tục di chuyển tâm theo
    setViewSpy.mockClear()
    fireEvent.change(screen.getByLabelText(/Vĩ độ/i), { target: { value: '16.0544' } })
    fireEvent.change(screen.getByLabelText(/Kinh độ/i), { target: { value: '108.2022' } })

    await waitFor(() => {
      expect(setViewSpy).toHaveBeenCalledWith(
        [16.0544, 108.2022],
        expect.any(Number),
        expect.objectContaining({ animate: true }),
      )
    })
  })
})

it('không thay kết quả lọc rỗng của API bằng xưởng mẫu', async () => {
  vi.spyOn(workshopsApi, 'list').mockResolvedValue({
    items: [],
    meta: { page: 1, limit: 24, total: 0, totalPages: 0 },
  })
  renderRoutes('/workshops')
  fireEvent.click(await screen.findByRole('button', { name: 'Đón khách tham quan' }))
  expect(await screen.findByText('Không tìm thấy xưởng phù hợp với bộ lọc hiện tại.')).toBeInTheDocument()
  vi.restoreAllMocks()
})

describe('Duyệt xưởng và chứng nhận', () => {
  afterEach(() => vi.restoreAllMocks())

  it('nghệ nhân bị từ chối xem được lý do và gửi duyệt lại', async () => {
    vi.spyOn(workshopsApi, 'mine').mockResolvedValue({
      ...mockWorkshop,
      approvalStatus: WorkshopApproval.REJECTED,
      reviewNote: 'Thiếu ảnh xưởng',
      certificates: [],
    })
    const resubmit = vi.spyOn(workshopsApi, 'resubmit').mockResolvedValue(mockWorkshop)
    renderRoutes('/artisan/profile')
    expect(await screen.findByText(/Thiếu ảnh xưởng/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Gửi duyệt lại' }))
    await waitFor(() => expect(resubmit).toHaveBeenCalledTimes(1))
  })

  it('nghệ nhân khai số điện thoại và tài khoản nhận tiền', async () => {
    vi.spyOn(workshopsApi, 'mine').mockResolvedValue({ ...mockWorkshop, certificates: [] })
    vi.spyOn(workshopsApi, 'banks').mockResolvedValue([{ bin: '970436', name: 'Vietcombank' }])
    const update = vi.spyOn(workshopsApi, 'updateMine').mockResolvedValue(mockWorkshop)
    const saveBank = vi.spyOn(workshopsApi, 'setBankAccount').mockResolvedValue(mockWorkshop)
    renderRoutes('/artisan/profile')

    const phone = await screen.findByLabelText('Số điện thoại liên hệ')
    await screen.findByDisplayValue('Xưởng tranh dòng họ Nguyễn Đăng')
    fireEvent.change(phone, { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/Số điện thoại không hợp lệ/)).toBeInTheDocument()
    fireEvent.change(phone, { target: { value: '0912 345 678' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    await waitFor(() => expect(update.mock.calls[0]?.[0]).toMatchObject({ contactPhone: '0912345678' }))

    fireEvent.change(await screen.findByLabelText('Ngân hàng'), { target: { value: '970436' } })
    fireEvent.change(screen.getByLabelText('Số tài khoản'), { target: { value: '12' } })
    fireEvent.change(screen.getByLabelText('Tên chủ tài khoản'), { target: { value: 'Nguyễn Đăng Tâm' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu tài khoản' }))
    expect(await screen.findByText(/Số tài khoản gồm 6 đến 19/)).toBeInTheDocument()
    expect(saveBank).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Số tài khoản'), { target: { value: '0011 2233 44' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu tài khoản' }))
    await waitFor(() => expect(saveBank.mock.calls[0]?.[0]).toMatchObject({ bankBin: '970436', accountNumber: '0011 2233 44' }))
  })

  it('giữ nguyên ô đang sửa dở khi hồ sơ tải lại sau khi thêm chứng nhận', async () => {
    vi.spyOn(workshopsApi, 'mine').mockResolvedValue({ ...mockWorkshop, certificates: [] })
    const add = vi.spyOn(workshopsApi, 'addCertificate').mockResolvedValue(certificate)
    renderRoutes('/artisan/profile')
    const name = await screen.findByDisplayValue('Xưởng tranh dòng họ Nguyễn Đăng')
    fireEvent.change(name, { target: { value: 'Tên đang sửa' } })
    fireEvent.change(screen.getByLabelText('Tên chứng nhận'), { target: { value: 'OCOP 4 sao' } })
    fireEvent.change(screen.getByLabelText('Nơi cấp'), { target: { value: 'Bắc Ninh' } })
    vi.mocked(workshopsApi.mine).mockResolvedValue({ ...mockWorkshop, story: 'Mới', certificates: [certificate] })
    fireEvent.click(screen.getByRole('button', { name: 'Thêm chứng nhận' }))
    expect(await screen.findByText('Nghệ nhân ưu tú')).toBeInTheDocument()
    expect(add.mock.calls[0]?.[0]).toMatchObject({ name: 'OCOP 4 sao', issuer: 'Bắc Ninh' })
    expect(name).toHaveValue('Tên đang sửa')
  })

  it('ban quản lý phải ghi lý do khi từ chối, và xác minh được chứng nhận', async () => {
    vi.spyOn(workshopsApi, 'adminList').mockResolvedValue({
      items: [
        {
          ...mockWorkshop,
          approvalStatus: WorkshopApproval.PENDING,
          certificates: [{ ...certificate, verifiedAt: null }],
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    })
    const review = vi.spyOn(workshopsApi, 'review').mockResolvedValue(mockWorkshop)
    const verify = vi.spyOn(workshopsApi, 'verifyCertificate').mockResolvedValue(certificate)
    renderRoutes('/admin/workshops')
    fireEvent.click(await screen.findByRole('button', { name: 'Xác minh' }))
    await waitFor(() => expect(verify).toHaveBeenCalledWith('cert-01', true))

    // Nút lọc trạng thái cũng tên "Từ chối" nên lấy nút trong danh sách xưởng
    fireEvent.click(screen.getAllByRole('button', { name: 'Từ chối' }).at(-1)!)
    const confirm = await screen.findByRole('button', { name: 'Từ chối hồ sơ' })
    expect(confirm).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Lý do'), { target: { value: 'Thiếu ảnh xưởng' } })
    fireEvent.click(confirm)
    await waitFor(() =>
      expect(review).toHaveBeenCalledWith('ws-01', WorkshopApproval.REJECTED, 'Thiếu ảnh xưởng'),
    )
  })
})
