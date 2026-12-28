import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { artworksApi } from '@/features/artworks/api'
import ArtworkDetailPage from '@/features/artworks/pages/ArtworkDetailPage'
import type { Artwork, ProductionBatch, ProductionStep } from '@/types/api'
import { ArtworkStatus, BatchStatus, StepKind } from '@/types/enums'
import { traceabilityApi } from './api'
import BatchDetailPage from './pages/BatchDetailPage'
import BatchListPage from './pages/BatchListPage'

const ARTWORK_ID = '11111111-1111-4111-8111-111111111111'
const BATCH_ID = '22222222-2222-4222-8222-222222222222'
const NEW_BATCH_ID = '33333333-3333-4333-8333-333333333333'
const STEP_ID = '44444444-4444-4444-8444-444444444444'

const mockArtwork: Artwork = {
  id: ARTWORK_ID,
  workshopId: 'ws-01',
  slug: 'dam-cuoi-chuot',
  title: 'Đám cưới chuột',
  theme: 'Châm biếm',
  story: null,
  paperType: 'Giấy dó quét điệp',
  technique: 'In mộc bản',
  displayPrice: '480000.00',
  saleEnabled: true,
  stockQuantity: 10,
  coverUrl: null,
  status: ArtworkStatus.PUBLISHED,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
}

const mockStep: ProductionStep = {
  id: STEP_ID,
  batchId: BATCH_ID,
  kind: StepKind.PAPER_COATING,
  title: 'Quét điệp lớp 1',
  description: 'Trộn bột vỏ sò điệp với hồ nếp',
  occurredAt: '2026-12-10T00:00:00Z',
  sortOrder: 0,
  images: [],
}

const mockBatch: ProductionBatch = {
  id: BATCH_ID,
  artworkId: ARTWORK_ID,
  batchCode: 'DH-20261210-AA01',
  quantity: 20,
  status: BatchStatus.PLANNED,
  startedAt: null,
  completedAt: null,
  publicVisible: true,
  createdAt: '2026-12-10T00:00:00Z',
  artwork: { id: ARTWORK_ID, title: 'Đám cưới chuột', slug: 'dam-cuoi-chuot' },
  steps: [mockStep],
}

function renderBatchesApp(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/artisan/batches', element: <BatchListPage /> },
      { path: '/artisan/batches/:id', element: <BatchDetailPage /> },
      { path: '/artisan/artworks/new', element: <p>New Artwork Page</p> },
      { path: '/artworks/:slug', element: <ArtworkDetailPage /> },
      { path: '/trace/:batchCode', element: <p>Public Trace Page</p> },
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

describe('Lô sản xuất & Nhật ký công đoạn (Artisan)', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('cho phép tạo lô mới từ BatchListPage, không hỏi mã lô và điều hướng sang trang chi tiết', async () => {
    vi.spyOn(traceabilityApi, 'mine').mockResolvedValue({ items: [mockBatch], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } })
    vi.spyOn(artworksApi, 'mine').mockResolvedValue({ items: [mockArtwork], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } })
    const createSpy = vi.spyOn(traceabilityApi, 'create').mockResolvedValue({
      ...mockBatch,
      id: NEW_BATCH_ID,
      batchCode: 'DH-2026-01',
      quantity: 25,
    })
    vi.spyOn(traceabilityApi, 'byId').mockResolvedValue({
      ...mockBatch,
      id: NEW_BATCH_ID,
      batchCode: 'DH-2026-01',
      quantity: 25,
      steps: [],
    })
    vi.spyOn(traceabilityApi, 'qrObjectUrl').mockResolvedValue('blob:mock-qr')

    const { router } = renderBatchesApp('/artisan/batches')

    expect(await screen.findByText('DH-20261210-AA01')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Tạo lô mới/i }))
    expect(await screen.findByRole('heading', { name: /Tạo lô sản xuất mới/i })).toBeInTheDocument()

    await screen.findByRole('option', { name: 'Đám cưới chuột' })

    // Gửi khi chưa chọn tác phẩm sẽ báo lỗi validate
    fireEvent.click(screen.getByRole('button', { name: /Tạo lô sản xuất/i }))
    expect(await screen.findByText(/Vui lòng chọn tác phẩm/i)).toBeInTheDocument()
    expect(createSpy).not.toHaveBeenCalled()

    // Mã lô do hệ thống tự cấp nên form không có ô nhập
    expect(screen.queryByLabelText(/Mã lô/i)).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Tác phẩm/i), { target: { value: ARTWORK_ID } })
    fireEvent.change(screen.getByLabelText(/Số lượng bản in/i), { target: { value: '25' } })

    fireEvent.click(screen.getByRole('button', { name: /Tạo lô sản xuất/i }))

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        artworkId: ARTWORK_ID,
        quantity: 25,
        publicVisible: true,
      })
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/artisan/batches/${NEW_BATCH_ID}`)
    })
  })

  it('hướng dẫn thêm tác phẩm trước khi tạo lô nếu xưởng chưa có tranh nào', async () => {
    vi.spyOn(traceabilityApi, 'mine').mockResolvedValue({ items: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } })
    vi.spyOn(artworksApi, 'mine').mockResolvedValue({ items: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } })

    renderBatchesApp('/artisan/batches')

    expect(await screen.findByText(/Chưa có lô sản xuất nào/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Tạo lô mới/i }))

    expect(await screen.findByText(/Xưởng chưa có tác phẩm nào/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tạo lô sản xuất/i })).toBeDisabled()
  })

  it('hỗ trợ cập nhật trạng thái lô, thêm công đoạn, tải ảnh minh chứng và xoá công đoạn ở BatchDetailPage', async () => {
    vi.spyOn(traceabilityApi, 'byId').mockResolvedValue(mockBatch)
    vi.spyOn(traceabilityApi, 'qrObjectUrl').mockResolvedValue('blob:mock-qr')
    const updateSpy = vi.spyOn(traceabilityApi, 'update').mockResolvedValue({
      ...mockBatch,
      status: BatchStatus.IN_PROGRESS,
    })
    const addStepSpy = vi.spyOn(traceabilityApi, 'addStep').mockResolvedValue({
      ...mockStep,
      id: '55555555-5555-4555-8555-555555555555',
      kind: StepKind.PRINTING,
      title: 'In 5 ván màu tự nhiên',
    })
    const uploadSpy = vi.spyOn(traceabilityApi, 'uploadStepImages').mockResolvedValue([])
    const removeStepSpy = vi.spyOn(traceabilityApi, 'removeStep').mockResolvedValue({} as never)

    renderBatchesApp(`/artisan/batches/${BATCH_ID}`)

    expect(await screen.findByRole('heading', { name: /Lô DH-20261210-AA01/i })).toBeInTheDocument()
    expect(screen.getByText('Quét điệp lớp 1')).toBeInTheDocument()

    // 1. Đổi trạng thái lô & công khai QR
    fireEvent.change(screen.getByLabelText(/Trạng thái lô sản xuất/i), {
      target: { value: BatchStatus.IN_PROGRESS },
    })
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(BATCH_ID, { status: BatchStatus.IN_PROGRESS })
    })

    fireEvent.click(screen.getByLabelText(/Công khai khi khách quét mã QR/i))
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(BATCH_ID, { publicVisible: false })
    })

    // 2. Thêm công đoạn mới
    fireEvent.click(screen.getByRole('button', { name: /Thêm công đoạn/i }))
    expect(await screen.findByRole('heading', { name: /Thêm công đoạn sản xuất/i })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Loại công đoạn/i), {
      target: { value: StepKind.PRINTING },
    })
    fireEvent.change(screen.getByLabelText(/Ngày thực hiện/i), {
      target: { value: '2026-12-15' },
    })
    fireEvent.change(screen.getByLabelText(/Tiêu đề công đoạn/i), {
      target: { value: 'In 5 ván màu tự nhiên' },
    })
    fireEvent.change(screen.getByLabelText(/Mô tả chi tiết/i), {
      target: { value: 'Ép từng ván màu đỏ son, vàng hoè, chàm' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Lưu công đoạn/i }))

    await waitFor(() => {
      expect(addStepSpy).toHaveBeenCalledWith(BATCH_ID, {
        kind: StepKind.PRINTING,
        title: 'In 5 ván màu tự nhiên',
        description: 'Ép từng ván màu đỏ son, vàng hoè, chàm',
        occurredAt: '2026-12-15',
      })
    })

    // 3. Tải ảnh minh chứng cho công đoạn
    fireEvent.click(screen.getByRole('button', { name: /Thêm ảnh minh chứng/i }))
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    expect(fileInput).not.toBeNull()
    const file = new File(['fake-image'], 'step-proof.webp', { type: 'image/webp' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    fireEvent.click(await screen.findByRole('button', { name: /Tải lên 1 ảnh/i }))
    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith(BATCH_ID, STEP_ID, [file])
    })

    // 4. Xoá công đoạn (xác nhận 2 bước)
    fireEvent.click(screen.getByRole('button', { name: /Xoá công đoạn/i }))
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận xoá/i }))
    await waitFor(() => {
      expect(removeStepSpy).toHaveBeenCalledWith(BATCH_ID, STEP_ID)
    })
  })

  it('hỏi lại trước khi hoàn thành lô, và khoá nhật ký sau đó', async () => {
    const byId = vi.spyOn(traceabilityApi, 'byId').mockResolvedValue(mockBatch)
    vi.spyOn(traceabilityApi, 'qrObjectUrl').mockResolvedValue('blob:qr')
    const update = vi.spyOn(traceabilityApi, 'update').mockResolvedValue(mockBatch)
    renderBatchesApp(`/artisan/batches/${BATCH_ID}`)

    fireEvent.change(await screen.findByLabelText('Trạng thái lô sản xuất'), {
      target: { value: BatchStatus.COMPLETED },
    })
    expect(update).not.toHaveBeenCalled()
    byId.mockResolvedValue({ ...mockBatch, status: BatchStatus.COMPLETED })
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành và khoá nhật ký' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(BATCH_ID, { status: BatchStatus.COMPLETED }))

    expect(await screen.findByText(/nhật ký đã khoá/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Xoá công đoạn/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thêm công đoạn/ })).not.toBeInTheDocument()
  })

  it('chặn tải quá 6 ảnh minh chứng cho một công đoạn và trừ đi số ảnh đã có sẵn', async () => {
    const existingImages = Array.from({ length: 4 }, (_, i) => ({
      id: `img-${i + 1}`,
      cloudinaryPublicId: `steps/${STEP_ID}/img-${i + 1}`,
      url: `/api/v1/trace/images/img-${i + 1}`,
      alt: null,
      sortOrder: i,
    }))
    vi.spyOn(traceabilityApi, 'byId').mockResolvedValue({
      ...mockBatch,
      steps: [{ ...mockStep, images: existingImages }],
    })
    vi.spyOn(traceabilityApi, 'qrObjectUrl').mockResolvedValue('blob:mock-qr')
    const uploadSpy = vi.spyOn(traceabilityApi, 'uploadStepImages').mockResolvedValue([])

    renderBatchesApp(`/artisan/batches/${BATCH_ID}`)

    expect(await screen.findByText('Quét điệp lớp 1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Thêm ảnh minh chứng/i }))

    // Đã có 4/6 ảnh -> chỉ cho chọn thêm tối đa 2 ảnh
    expect(screen.getByText(/4\/6 ảnh/)).toBeInTheDocument()
    expect(screen.getByText(/Chọn ảnh \(tối đa 2 ảnh\)/)).toBeInTheDocument()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const threeFiles = [1, 2, 3].map(
      (n) => new File(['img'], `proof-${n}.webp`, { type: 'image/webp' }),
    )
    fireEvent.change(fileInput, { target: { files: threeFiles } })

    expect(await screen.findByText('Tối đa 2 ảnh mỗi lần')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tải lên/i })).not.toBeInTheDocument()
    expect(uploadSpy).not.toHaveBeenCalled()
  })

  it('báo lỗi khi chọn 7 ảnh minh chứng ở công đoạn chưa có ảnh nào', async () => {
    vi.spyOn(traceabilityApi, 'byId').mockResolvedValue(mockBatch)
    vi.spyOn(traceabilityApi, 'qrObjectUrl').mockResolvedValue('blob:mock-qr')
    const uploadSpy = vi.spyOn(traceabilityApi, 'uploadStepImages').mockResolvedValue([])

    renderBatchesApp(`/artisan/batches/${BATCH_ID}`)

    expect(await screen.findByText('Quét điệp lớp 1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Thêm ảnh minh chứng/i }))

    expect(screen.getByText(/Chọn ảnh \(tối đa 6 ảnh\)/)).toBeInTheDocument()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const sevenFiles = Array.from(
      { length: 7 },
      (_, i) => new File(['img'], `proof-${i + 1}.jpg`, { type: 'image/jpeg' }),
    )
    fireEvent.change(fileInput, { target: { files: sevenFiles } })

    expect(await screen.findByText('Tối đa 6 ảnh mỗi lần')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tải lên/i })).not.toBeInTheDocument()
    expect(uploadSpy).not.toHaveBeenCalled()
  })

  it('trang chi tiết sản phẩm có nút Xem QR bên cạnh từng mã lô và mở popup hiển thị QR thực tế', async () => {
    vi.spyOn(artworksApi, 'bySlug').mockResolvedValue({
      ...mockArtwork,
      batches: [
        { batchCode: 'DH-2026-001', status: BatchStatus.COMPLETED, completedAt: '2026-10-20T00:00:00Z' },
      ],
    })
    const qrSpy = vi.spyOn(traceabilityApi, 'publicQrObjectUrl').mockResolvedValue('blob:public-qr-001')

    renderBatchesApp('/artworks/dam-cuoi-chuot')

    const openQrBtn = await screen.findByRole('button', { name: 'Xem mã QR lô DH-2026-001' })
    expect(qrSpy).not.toHaveBeenCalled()

    fireEvent.click(openQrBtn)
    await waitFor(() => expect(qrSpy).toHaveBeenCalledWith('DH-2026-001'))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByAltText('Mã QR truy xuất lô DH-2026-001')).toHaveAttribute(
      'src',
      'blob:public-qr-001',
    )
    expect(within(dialog).getByRole('link', { name: /Tải QR/i })).toHaveAttribute(
      'download',
      'qr-DH-2026-001.png',
    )
    expect(within(dialog).getByRole('link', { name: /Mở trang truy xuất/i })).toHaveAttribute(
      'href',
      '/trace/DH-2026-001',
    )
  })
})
