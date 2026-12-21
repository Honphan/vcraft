import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { bidsApi } from '@/features/bids/api'
import InvitationsPage from '@/features/bids/pages/InvitationsPage'
import { workshopsApi } from '@/features/workshops/api'
import type { Bid, Rfq, Workshop } from '@/types/api'
import { AllocationStatus, BidStatus, RfqStatus, WorkshopApproval } from '@/types/enums'
import { rfqsApi } from './api'
import RfqDetailPage from './pages/RfqDetailPage'

const RFQ_ID = '11111111-1111-4111-8111-111111111111'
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

const mockWorkshops: Workshop[] = [
  {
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
  },
]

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

  it('cho phép Buyer chọn xưởng cụ thể khi gửi RFQ bản nháp', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({ ...baseRfq, status: RfqStatus.DRAFT, version: 0 })
    vi.spyOn(workshopsApi, 'list').mockResolvedValue({
      items: mockWorkshops,
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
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
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận gửi/i }))

    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledWith(RFQ_ID, 0, [WS_1])
    })
  })

  it('cho phép Buyer chia sản lượng cho nhiều xưởng và gọi rfqsApi.accept khi khớp tổng số lượng', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue(baseRfq)
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue(mockBids)
    const acceptSpy = vi.spyOn(rfqsApi, 'accept').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 3,
    })

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)
    expect(await screen.findByText('Xưởng Nguyễn Đăng')).toBeInTheDocument()

    const submitBtn = screen.getByRole('button', { name: /Chấp nhận & phân bổ đơn/i })
    expect(submitBtn).toBeDisabled()

    // Chọn xưởng 1 (tự gợi ý tối đa 60 bản -> thiếu 40)
    fireEvent.click(screen.getByLabelText(/Chọn báo giá của Xưởng Nguyễn Đăng/i))
    expect(screen.getByText(/Còn thiếu 40 bản/i)).toBeInTheDocument()
    expect(submitBtn).toBeDisabled()

    // Chọn xưởng 2 (tự gợi ý 40 bản còn lại -> khớp 100/100)
    fireEvent.click(screen.getByLabelText(/Chọn báo giá của Xưởng Nguyễn Hữu/i))
    expect(screen.getByText(/Khớp số lượng yêu cầu/i)).toBeInTheDocument()
    expect(submitBtn).toBeEnabled()

    fireEvent.click(submitBtn)
    await waitFor(() => {
      expect(acceptSpy).toHaveBeenCalledWith(RFQ_ID, 2, [
        { bidId: BID_1, allocatedQuantity: 60 },
        { bidId: BID_2, allocatedQuantity: 40 },
      ])
    })
  })

  it('hiển thị phân bổ & cho phép Buyer chuyển ACCEPTED sang IN_PRODUCTION', async () => {
    vi.spyOn(rfqsApi, 'byId').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.ACCEPTED,
      version: 3,
    })
    vi.spyOn(rfqsApi, 'bids').mockResolvedValue([
      { ...mockBids[0], status: BidStatus.ACCEPTED },
    ])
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
    const changeSpy = vi.spyOn(rfqsApi, 'changeStatus').mockResolvedValue({
      ...baseRfq,
      status: RfqStatus.IN_PRODUCTION,
      version: 4,
    })

    renderRfqRoutes(`/buyer/rfqs/${RFQ_ID}`)
    expect(await screen.findByText(/Phân bổ sản lượng & tiến độ các xưởng/i)).toBeInTheDocument()
    expect(await screen.findByText('100 bản')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Bắt đầu sản xuất/i }))
    await waitFor(() => {
      expect(changeSpy).toHaveBeenCalledWith(RFQ_ID, 3, RfqStatus.IN_PRODUCTION)
    })
  })

  it('cho phép Nghệ nhân rút báo giá đang chờ và cập nhật tiến độ phân bổ sản xuất', async () => {
    vi.spyOn(rfqsApi, 'invited').mockResolvedValue({
      items: [{ ...baseRfq, bids: [mockBids[0]] }],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    })
    vi.spyOn(bidsApi, 'mine').mockResolvedValue([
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
          status: AllocationStatus.ASSIGNED,
        },
      },
    ])
    const withdrawSpy = vi.spyOn(bidsApi, 'withdraw').mockResolvedValue({
      ...mockBids[0],
      status: BidStatus.WITHDRAWN,
    })
    const progressSpy = vi.spyOn(rfqsApi, 'updateAllocationStatus').mockResolvedValue({
      id: ALLOC_1,
      bidId: BID_1,
      allocatedQuantity: 60,
      status: AllocationStatus.IN_PRODUCTION,
    })

    renderRfqRoutes('/artisan/invitations')

    // 1. Rút báo giá trên tab Lời mời báo giá
    fireEvent.click(await screen.findByRole('button', { name: /Rút báo giá/i }))
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận rút/i }))
    await waitFor(() => {
      expect(withdrawSpy).toHaveBeenCalledWith(BID_1)
    })

    // 2. Sang tab Báo giá đã gửi & tiến độ sản xuất -> bắt đầu sản xuất
    fireEvent.click(screen.getByRole('tab', { name: /Báo giá đã gửi & tiến độ sản xuất/i }))
    fireEvent.click(await screen.findByRole('button', { name: /Bắt đầu sản xuất/i }))
    await waitFor(() => {
      expect(progressSpy).toHaveBeenCalledWith(ALLOC_1, AllocationStatus.IN_PRODUCTION)
    })
  })
})
