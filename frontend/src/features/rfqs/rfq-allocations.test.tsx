import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { bidsApi } from '@/features/bids/api'
import InvitationsPage from '@/features/bids/pages/InvitationsPage'
import { workshopsApi } from '@/features/workshops/api'
import { useAuthStore } from '@/stores/auth.store'
import type { Bid, Rfq, Workshop } from '@/types/api'
import { AllocationStatus, BidStatus, RfqStatus, UserRole, WorkshopApproval } from '@/types/enums'
import { rfqsApi } from './api'
import RfqDetailPage from './pages/RfqDetailPage'

const RFQ_ID = '11111111-1111-4111-8111-111111111111'
const RFQ_ID_2 = '77777777-7777-4777-8777-777777777777'
const WS_1 = '22222222-2222-4222-8222-222222222222'
const WS_2 = '33333333-3333-4333-8333-333333333333'
const BID_1 = '44444444-4444-4444-8444-444444444444'
const BID_2 = '55555555-5555-4555-8555-555555555555'
const ALLOC_1 = '66666666-6666-4666-8666-666666666666'

const baseRfq: Rfq = {
  id: RFQ_ID,
  buyerId: 'buyer-01',
  artworkId: null,
  title: 'Đặt in 100 bức Đám cưới chuột làm quà tặng',
  description: 'In giấy điệp 2 nước, đóng ống tre',
  quantity: 100,
  requiredDate: '2027-01-20T00:00:00Z',
  deliveryAddress: 'Quận Hoàn Kiếm, Hà Nội',
  referenceImageUrl: null,
  status: RfqStatus.BIDDING,
  version: 2,
  sentAt: '2026-12-10T00:00:00Z',
  acceptedAt: null,
  deliveredAt: null,
  createdAt: '2026-12-09T00:00:00Z',
}

const mockWorkshop1: Workshop = {
  id: WS_1,
  ownerId: 'o1',
  slug: 'xuong-nguyen-dang',
  name: 'Xưởng Nguyễn Đăng',
  story: null,
  address: 'Song Hồ, Bắc Ninh',
  latitude: null,
  longitude: null,
  visitingEnabled: true,
  visitingHours: null,
  approvalStatus: WorkshopApproval.APPROVED,
  approvedAt: null,
  createdAt: '2026-12-01T00:00:00Z',
}

const mockWorkshop2: Workshop = {
  ...mockWorkshop1,
  id: WS_2,
  ownerId: 'o2',
  slug: 'xuong-nguyen-huu',
  name: 'Xưởng Nguyễn Hữu',
}

const mockBids: Bid[] = [
  {
    id: BID_1,
    rfqId: RFQ_ID,
    workshopId: WS_1,
    unitPrice: '200000',
    offeredQuantity: 60,
    leadDays: 10,
    message: 'Sẵn ván khắc cổ',
    status: BidStatus.SUBMITTED,
    createdAt: '2026-12-11T00:00:00Z',
    workshop: { id: WS_1, name: 'Xưởng Nguyễn Đăng', slug: 'xuong-nguyen-dang' },
  },
  {
    id: BID_2,
    rfqId: RFQ_ID,
    workshopId: WS_2,
    unitPrice: '210000',
    offeredQuantity: 80,
    leadDays: 12,
    message: 'Hỗ trợ đóng gói',
    status: BidStatus.SUBMITTED,
    createdAt: '2026-12-11T00:00:00Z',
    workshop: { id: WS_2, name: 'Xưởng Nguyễn Hữu', slug: 'xuong-nguyen-huu' },
  },
]

function renderRfqRoutes(initialEntry: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path: '/buyer/rfqs/:id', element: <RfqDetailPage /> },
      { path: '/admin/rfqs/:id', element: <RfqDetailPage /> },
      { path: '/artisan/invitations', element: <InvitationsPage /> },
    ],
    { initialEntries: [initialEntry] },
  )
  return render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('Luồng RFQ, Báo giá & Phân bổ đơn sỉ', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('cho phép Buyer chuyển trang danh sách xưởng, giữ xưởng đã chọn qua các trang và gửi RFQ', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({ ...baseRfq, status: RfqStatus.DRAFT, version: 0 })
    const workshopsSpy = vi.spyOn(workshopsApi, 'list').mockImplementation(async (params) => {
      if (params.page === 2) {
        return {
          items: [mockWorkshop2],
          meta: { page: 2, limit: 20, total: 21, totalPages: 2 },
        }
      }
      return {
        items: [mockWorkshop1],
        meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
      }
    })
    const sendSpy = vi.spyOn(rfqsApi, 'send').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.SENT,
      version: 1,
    })

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)
    fireEvent.click(await screen.findByRole('button', { name: /Gửi tới các xưởng/i }))
    fireEvent.click(await screen.findByLabelText(/Chọn xưởng cụ thể/i))

    fireEvent.click(await screen.findByLabelText(/Xưởng Nguyễn Đăng/i))
    fireEvent.click(screen.getByRole('button', { name: /^Sau$/i }))

    expect(await screen.findByLabelText(/Xưởng Nguyễn Hữu/i)).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText(/Xưởng Nguyễn Hữu/i))
    expect(workshopsSpy).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 20 }))

    fireEvent.click(screen.getByRole('button', { name: /Xác nhận gửi/i }))

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith(RFQ_ID, 0, [WS_1, WS_2])
    })
  })

  it('Buyer chọn báo giá, từ chối số thập phân (không parseInt) và lưu phân bổ qua PUT /rfqs/:id/selection', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue(baseRfq)
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue(mockBids)
    const saveSelectionSpy = vi.spyOn(rfqsApi, 'saveSelection').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 3,
    })

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)
    expect(await screen.findByText('Xưởng Nguyễn Đăng')).toBeInTheDocument()

    const submitBtn = screen.getByRole('button', { name: /Lưu lựa chọn & phân bổ/i })
    expect(submitBtn).toBeDisabled()

    // Chọn xưởng 1 (tối đa 60) và xưởng 2 (tối đa 80)
    fireEvent.click(screen.getByLabelText(/Chọn báo giá của Xưởng Nguyễn Đăng/i))
    fireEvent.click(screen.getByLabelText(/Chọn báo giá của Xưởng Nguyễn Hữu/i))

    const qtyInput1 = screen.getByLabelText(/Sản lượng phân bổ cho Xưởng Nguyễn Đăng/i)
    const qtyInput2 = screen.getByLabelText(/Sản lượng phân bổ cho Xưởng Nguyễn Hữu/i)

    // Nhập số thập phân 40.5 -> phải báo lỗi số nguyên và khóa nút lưu (không cắt thành 40)
    fireEvent.change(qtyInput1, { target: { value: '40.5' } })
    fireEvent.change(qtyInput2, { target: { value: '60' } })
    expect(screen.getByText(/Nhập số nguyên từ 1 đến 60/i)).toBeInTheDocument()
    expect(qtyInput1).toHaveAttribute('aria-invalid', 'true')
    expect(submitBtn).toBeDisabled()

    // Sửa lại thành số nguyên hợp lệ (60 + 40 = 100)
    fireEvent.change(qtyInput1, { target: { value: '60' } })
    fireEvent.change(qtyInput2, { target: { value: '40' } })
    expect(screen.getByText(/Khớp tổng số lượng đơn hàng/i)).toBeInTheDocument()
    expect(submitBtn).toBeEnabled()

    fireEvent.click(submitBtn)
    await waitFor(() => {
      expect(saveSelectionSpy).toHaveBeenCalledWith(RFQ_ID, 2, [
        { bidId: BID_1, allocatedQuantity: 60 },
        { bidId: BID_2, allocatedQuantity: 40 },
      ])
    })
  })

  it('hiện tổng tiền khi chia sản lượng và cảnh báo xưởng làm không kịp', async () => {
    const soon = new Date(Date.now() + 11 * 24 * 60 * 60 * 1000)
    const requiredDate = new Date(Date.UTC(soon.getFullYear(), soon.getMonth(), soon.getDate())).toISOString()
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({ ...baseRfq, requiredDate })
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue(mockBids)
    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)

    // Cần sau 11 ngày: xưởng 10 ngày kịp, xưởng 12 ngày trễ 1 ngày
    expect(await screen.findAllByText(/^Trễ/)).toHaveLength(1)
    expect(screen.getByText('Trễ 1 ngày so với ngày cần hàng')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Chọn báo giá của Xưởng Nguyễn Đăng'))
    fireEvent.click(screen.getByLabelText('Chọn báo giá của Xưởng Nguyễn Hữu'))
    // 60 × 200.000 + 40 × 210.000
    expect(screen.getByText(/20\.400\.000/)).toBeInTheDocument()
  })

  it('xưởng thấy nơi giao khi chào giá, và liên hệ của khách khi đã được chọn', async () => {
    const rfq = { ...baseRfq, bids: [] }
    const won = {
      ...baseRfq,
      id: 'rfq-won',
      title: 'Đơn đã chốt',
      status: RfqStatus.ACCEPTED,
      buyer: { id: 'buyer-01', fullName: 'Trần Bưởi', email: 'buoi@test.invalid' },
      bids: [{ ...mockBids[0], status: BidStatus.ACCEPTED }],
    }
    vi.spyOn(rfqsApi, 'invited').mockResolvedValue({
      items: [rfq, won],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
    })
    renderRfqRoutes('/artisan/invitations')
    expect(await screen.findAllByText(/Quận Hoàn Kiếm, Hà Nội/)).toHaveLength(2)
    expect(screen.getAllByText(/Khách hàng:/)).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'buoi@test.invalid' })).toBeInTheDocument()
  })

  it('Buyer chỉnh sửa lại phân bổ khi RFQ ở trạng thái ACCEPTED trước khi bắt đầu sản xuất', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 3,
    })
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue([
      { ...mockBids[0], status: BidStatus.ACCEPTED },
      { ...mockBids[1], status: BidStatus.ACCEPTED },
    ])
    vi.spyOn(rfqsApi, 'allocations').mockResolvedValue([
      {
        id: ALLOC_1,
        bidId: BID_1,
        allocatedQuantity: 60,
        status: AllocationStatus.ASSIGNED,
        bid: {
          id: BID_1,
          unitPrice: '200000',
          leadDays: 10,
          offeredQuantity: 60,
          status: BidStatus.ACCEPTED,
          workshop: { id: WS_1, name: 'Xưởng Nguyễn Đăng', slug: 'xuong-nguyen-dang' },
        },
      },
      {
        id: '88888888-8888-4888-8888-888888888888',
        bidId: BID_2,
        allocatedQuantity: 40,
        status: AllocationStatus.ASSIGNED,
        bid: {
          id: BID_2,
          unitPrice: '210000',
          leadDays: 12,
          offeredQuantity: 80,
          status: BidStatus.ACCEPTED,
          workshop: { id: WS_2, name: 'Xưởng Nguyễn Hữu', slug: 'xuong-nguyen-huu' },
        },
      },
    ])
    const saveSelectionSpy = vi.spyOn(rfqsApi, 'saveSelection').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 4,
    })

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)
    const qtyInput1 = await screen.findByLabelText(/Sản lượng phân bổ cho Xưởng Nguyễn Đăng/i)
    const qtyInput2 = screen.getByLabelText(/Sản lượng phân bổ cho Xưởng Nguyễn Hữu/i)

    fireEvent.change(qtyInput1, { target: { value: '30' } })
    fireEvent.change(qtyInput2, { target: { value: '70' } })

    // Chưa lưu thì không được bắt đầu sản xuất với phân bổ cũ
    expect(screen.getByRole('button', { name: /Bắt đầu sản xuất/i })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật phân bổ/i }))
    await waitFor(() => {
      expect(saveSelectionSpy).toHaveBeenCalledWith(RFQ_ID, 3, [
        { bidId: BID_1, allocatedQuantity: 30 },
        { bidId: BID_2, allocatedQuantity: 70 },
      ])
    })
  })

  it('Buyer xác nhận giao hàng qua POST /rfqs/:id/complete, hiện trạng thái đang xác nhận và lỗi inline nếu thất bại', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.IN_PRODUCTION,
      version: 5,
    })
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue([{ ...mockBids[0], status: BidStatus.ACCEPTED }])
    vi.spyOn(rfqsApi, 'allocations').mockResolvedValue([
      {
        id: ALLOC_1,
        bidId: BID_1,
        allocatedQuantity: 100,
        status: AllocationStatus.COMPLETED,
        bid: {
          id: BID_1,
          unitPrice: '200000',
          leadDays: 10,
          offeredQuantity: 100,
          status: BidStatus.ACCEPTED,
          workshop: { id: WS_1, name: 'Xưởng Nguyễn Đăng', slug: 'xuong-nguyen-dang' },
        },
      },
    ])

    let rejectComplete!: (err: Error) => void
    const completeSpy = vi.spyOn(rfqsApi, 'complete').mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectComplete = reject
        }),
    )

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)
    const confirmBtn = await screen.findByRole('button', { name: /Xác nhận đã giao hàng/i })
    await waitFor(() => expect(confirmBtn).toBeEnabled())

    fireEvent.click(confirmBtn)
    await waitFor(() => {
      expect(completeSpy).toHaveBeenCalledWith(RFQ_ID, 5)
    })

    const busyBtn = await screen.findByRole('button', { name: /Đang xác nhận…/i })
    expect(busyBtn).toBeDisabled()
    expect(busyBtn).toHaveAttribute('aria-busy', 'true')

    rejectComplete(new Error('Chưa đủ điều kiện xác nhận giao hàng'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa đủ điều kiện xác nhận giao hàng',
    )
    expect(await screen.findByRole('button', { name: /Xác nhận đã giao hàng/i })).toBeEnabled()
  })

  it('hiển thị trạng thái đang gửi (aria-busy), khóa nút và báo lỗi inline khi Buyer bấm Bắt đầu sản xuất', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 4,
    })
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue([{ ...mockBids[0], status: BidStatus.ACCEPTED }])
    vi.spyOn(rfqsApi, 'allocations').mockResolvedValue([
      {
        id: ALLOC_1,
        bidId: BID_1,
        allocatedQuantity: 100,
        status: AllocationStatus.ASSIGNED,
        bid: {
          id: BID_1,
          unitPrice: '200000',
          leadDays: 10,
          offeredQuantity: 100,
          status: BidStatus.ACCEPTED,
          workshop: { id: WS_1, name: 'Xưởng Nguyễn Đăng', slug: 'xuong-nguyen-dang' },
        },
      },
    ])

    let rejectChangeStatus!: (err: Error) => void
    vi.spyOn(rfqsApi, 'changeStatus').mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectChangeStatus = reject
        }),
    )

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)
    const startBtn = await screen.findByRole('button', { name: /Bắt đầu sản xuất/i })
    const cancelBtn = screen.getByRole('button', { name: /Huỷ yêu cầu/i })

    fireEvent.click(startBtn)

    const busyBtn = await screen.findByRole('button', { name: /Đang bắt đầu…/i })
    expect(busyBtn).toBeDisabled()
    expect(busyBtn).toHaveAttribute('aria-busy', 'true')
    expect(cancelBtn).toBeDisabled()

    rejectChangeStatus(new Error('Phiên bản RFQ đã thay đổi, vui lòng thử lại'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Phiên bản RFQ đã thay đổi, vui lòng thử lại',
    )
    expect(await screen.findByRole('button', { name: /Bắt đầu sản xuất/i })).toBeEnabled()
  })

  it('cho phép Nghệ nhân rút báo giá, gửi lại báo giá sau khi đã rút và phân trang danh sách lời mời', async () => {
    const invitedSpy = vi.spyOn(rfqsApi, 'invited').mockImplementation(async (params) => {
      if (params.page === 2) {
        return {
          items: [
            {
              ...baseRfq,
              id: RFQ_ID_2,
              title: 'Đặt in 50 bức Vinh hoa trang trí',
              bids: [{ ...mockBids[0], rfqId: RFQ_ID_2, status: BidStatus.WITHDRAWN }],
            },
          ],
          meta: { page: 2, limit: 20, total: 21, totalPages: 2 },
        }
      }
      return {
        items: [{ ...baseRfq, bids: [mockBids[0]] }],
        meta: { page: 1, limit: 20, total: 21, totalPages: 2 },
      }
    })
    vi.spyOn(bidsApi, 'mine').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    })
    const withdrawSpy = vi.spyOn(bidsApi, 'withdraw').mockResolvedValue({
      ...mockBids[0],
      status: BidStatus.WITHDRAWN,
    })
    const submitBidSpy = vi.spyOn(bidsApi, 'submit').mockResolvedValue({
      ...mockBids[0],
      rfqId: RFQ_ID_2,
      status: BidStatus.SUBMITTED,
    })

    renderRfqRoutes('/artisan/invitations')

    // Rút báo giá ở trang 1
    fireEvent.click(await screen.findByRole('button', { name: /Rút báo giá/i }))
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận rút/i }))
    await waitFor(() => {
      expect(withdrawSpy).toHaveBeenCalledWith(BID_1)
    })

    // Chuyển sang trang 2 (lời mời có báo giá trạng thái WITHDRAWN) -> hiện nút Gửi lại báo giá
    fireEvent.click(screen.getByRole('button', { name: /Trang sau/i }))
    expect(await screen.findByText('Đặt in 50 bức Vinh hoa trang trí')).toBeInTheDocument()
    expect(invitedSpy).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 20 }))

    fireEvent.click(screen.getByRole('button', { name: /Gửi lại báo giá/i }))
    fireEvent.click(await screen.findByRole('button', { name: /^Gửi báo giá$/i }))
    await waitFor(() => {
      expect(submitBidSpy).toHaveBeenCalledWith(
        RFQ_ID_2,
        expect.objectContaining({
          unitPrice: 200000,
          offeredQuantity: 60,
          leadDays: 10,
        }),
      )
    })
  })

  it('hiển thị trạng thái đang gửi và lỗi inline khi Nghệ nhân cập nhật tiến độ phân bổ thất bại', async () => {
    vi.spyOn(rfqsApi, 'invited').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    })
    vi.spyOn(bidsApi, 'mine').mockResolvedValue({
      items: [
        {
          ...mockBids[0],
          status: BidStatus.ACCEPTED,
          rfq: {
            id: RFQ_ID,
            title: baseRfq.title,
            quantity: 100,
            status: RfqStatus.IN_PRODUCTION,
          },
          allocation: {
            id: ALLOC_1,
            bidId: BID_1,
            allocatedQuantity: 60,
            status: AllocationStatus.IN_PRODUCTION,
          },
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    })

    let rejectProgress!: (err: Error) => void
    vi.spyOn(rfqsApi, 'updateAllocationStatus').mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectProgress = reject
        }),
    )

    renderRfqRoutes('/artisan/invitations')
    fireEvent.click(screen.getByRole('tab', { name: /Báo giá đã gửi & tiến độ sản xuất/i }))
    fireEvent.click(await screen.findByRole('button', { name: /Báo hoàn thành/i }))

    const busyBtn = await screen.findByRole('button', { name: /Đang báo hoàn thành…/i })
    expect(busyBtn).toBeDisabled()
    expect(busyBtn).toHaveAttribute('aria-busy', 'true')

    rejectProgress(new Error('Không thể cập nhật tiến độ phân bổ'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể cập nhật tiến độ phân bổ')
    expect(await screen.findByRole('button', { name: /Báo hoàn thành/i })).toBeEnabled()
  })

  it('khóa chỉnh sửa phân bổ khi API lấy phân bổ lỗi trên đơn ACCEPTED và mở lại đúng số liệu cũ sau khi thử lại', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 3,
    })
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue([
      { ...mockBids[0], status: BidStatus.ACCEPTED },
      { ...mockBids[1], status: BidStatus.ACCEPTED },
    ])
    const allocationsSpy = vi
      .spyOn(rfqsApi, 'allocations')
      .mockRejectedValueOnce(new Error('Lỗi tải dữ liệu phân bổ'))
      .mockResolvedValueOnce([
        {
          id: ALLOC_1,
          bidId: BID_1,
          allocatedQuantity: 25,
          status: AllocationStatus.ASSIGNED,
          bid: {
            id: BID_1,
            unitPrice: '200000',
            leadDays: 10,
            offeredQuantity: 60,
            status: BidStatus.ACCEPTED,
            workshop: { id: WS_1, name: 'Xưởng Nguyễn Đăng', slug: 'xuong-nguyen-dang' },
          },
        },
        {
          id: '88888888-8888-4888-8888-888888888888',
          bidId: BID_2,
          allocatedQuantity: 75,
          status: AllocationStatus.ASSIGNED,
          bid: {
            id: BID_2,
            unitPrice: '210000',
            leadDays: 12,
            offeredQuantity: 80,
            status: BidStatus.ACCEPTED,
            workshop: { id: WS_2, name: 'Xưởng Nguyễn Hữu', slug: 'xuong-nguyen-huu' },
          },
        },
      ])

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)

    // Khi API phân bổ lỗi -> phải hiện cảnh báo khóa chỉnh sửa, không hiện nút Cập nhật phân bổ hay ô nhập chia đều
    expect(
      await screen.findByText(/tạm khóa chỉnh sửa để tránh ghi đè dữ liệu cũ/i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cập nhật phân bổ/i })).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText(/Sản lượng phân bổ cho Xưởng Nguyễn Đăng/i),
    ).not.toBeInTheDocument()

    // Bấm thử tải lại -> tải thành công với đúng số liệu 25 và 75 (không bị chia đều 50/50)
    fireEvent.click(screen.getByRole('button', { name: /Thử tải lại phân bổ/i }))
    await waitFor(() => expect(allocationsSpy).toHaveBeenCalledTimes(2))

    const qtyInput1 = (await screen.findByLabelText(
      /Sản lượng phân bổ cho Xưởng Nguyễn Đăng/i,
    )) as HTMLInputElement
    const qtyInput2 = screen.getByLabelText(
      /Sản lượng phân bổ cho Xưởng Nguyễn Hữu/i,
    ) as HTMLInputElement

    expect(qtyInput1.value).toBe('25')
    expect(qtyInput2.value).toBe('75')
    expect(screen.getByRole('button', { name: /Cập nhật phân bổ/i })).toBeEnabled()
  })

  it('khóa chỉnh sửa phân bổ trong lúc API lấy phân bổ đang tải trên đơn ACCEPTED', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 3,
    })
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue([
      { ...mockBids[0], status: BidStatus.ACCEPTED },
      { ...mockBids[1], status: BidStatus.ACCEPTED },
    ])
    vi.spyOn(rfqsApi, 'allocations').mockImplementation(() => new Promise(() => {}))

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)

    expect(
      await screen.findByText(/Chức năng chỉnh sửa phân bổ sẽ mở sau khi tải xong/i),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cập nhật phân bổ/i })).not.toBeInTheDocument()
  })

  describe('Ban quản lý điều phối', () => {
    beforeEach(() => {
      useAuthStore.setState({ user: { id: 'admin-1', role: UserRole.ADMIN } as never })
      vi.spyOn(rfqsApi, 'bids').mockResolvedValue([])
      vi.spyOn(rfqsApi, 'allocations').mockResolvedValue([])
    })
    afterEach(() => useAuthStore.setState({ user: null }))

    it('mời thêm xưởng, bỏ qua xưởng đã mời', async () => {
      vi.spyOn(rfqsApi, 'byId').mockResolvedValue({
        ...baseRfq,
        buyer: { id: 'b1', fullName: 'Trần Khách', email: 'khach@example.org' },
        invitations: [{ workshopId: WS_1, workshop: { id: WS_1, name: 'Xưởng Nguyễn Đăng', slug: 'x' } }],
      } as Rfq)
      vi.spyOn(workshopsApi, 'list').mockResolvedValue({
        items: [mockWorkshop1, mockWorkshop2],
        meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
      })
      const invite = vi.spyOn(rfqsApi, 'invite').mockResolvedValue(baseRfq)

      renderRfqRoutes(`/admin/rfqs/${RFQ_ID}`)
      expect(await screen.findByText(/khach@example.org/)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Mời thêm xưởng' }))
      expect(await screen.findByRole('checkbox', { name: /Xưởng Nguyễn Đăng/ })).toBeDisabled()
      fireEvent.click(screen.getByRole('checkbox', { name: /Xưởng Nguyễn Hữu/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Gửi lời mời' }))
      await waitFor(() => expect(invite).toHaveBeenCalledWith(RFQ_ID, baseRfq.version, [WS_2]))
    })

    it('huỷ đơn đang sản xuất phải ghi lý do, không có nút xác nhận đã giao', async () => {
      vi.spyOn(rfqsApi, 'byId').mockResolvedValue({ ...baseRfq, status: RfqStatus.IN_PRODUCTION })
      const change = vi.spyOn(rfqsApi, 'changeStatus').mockResolvedValue(baseRfq)

      renderRfqRoutes(`/admin/rfqs/${RFQ_ID}`)
      fireEvent.click(await screen.findByRole('button', { name: 'Huỷ yêu cầu' }))
      const confirm = await screen.findByRole('button', { name: 'Xác nhận huỷ' })
      expect(confirm).toBeDisabled()
      fireEvent.change(screen.getByLabelText('Lý do huỷ'), { target: { value: 'Xưởng ngừng hoạt động' } })
      fireEvent.click(confirm)
      await waitFor(() =>
        expect(change).toHaveBeenCalledWith(
          RFQ_ID,
          baseRfq.version,
          RfqStatus.CANCELLED,
          'Xưởng ngừng hoạt động',
        ),
      )
      expect(screen.queryByRole('button', { name: /đã giao/i })).not.toBeInTheDocument()
    })
  })
})
