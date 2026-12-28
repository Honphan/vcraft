import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, type AxiosResponse } from 'axios'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { CartDrawer } from '@/components/common/CartDrawer'
import { artworksApi } from '@/features/artworks/api'
import { traceabilityApi } from '@/features/traceability/api'
import { workshopsApi } from '@/features/workshops/api'
import { useAuthStore } from '@/stores/auth.store'
import { useCartStore } from '@/stores/cart.store'
import type { Artwork, Order } from '@/types/api'
import { UserRole } from '@/types/enums'
import { ordersApi, type OrderPreview } from './api'
import { placeOrder } from './checkout'
import OrderDetailPage from './pages/OrderDetailPage'
import { checkoutSchema } from './schemas'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'

const artwork = (id: string, title: string): Artwork => ({
  id,
  workshopId: 'ws',
  slug: title,
  title,
  theme: null,
  story: null,
  paperType: null,
  technique: null,
  displayPrice: '100000.00',
  saleEnabled: true,
  stockQuantity: 10,
  coverUrl: null,
  status: 'PUBLISHED',
  createdAt: '',
  updatedAt: '',
})

const order = (extra: Partial<Order> = {}): Order => ({
  id: 'order-1',
  orderCode: 'VC-1',
  buyerId: 'u1',
  workshopId: 'ws-a',
  workshop: { name: 'Xưởng A', slug: 'xuong-a' },
  receiverName: 'Nguyễn An',
  receiverPhone: '0912345678',
  deliveryAddress: 'Hà Nội',
  note: null,
  shippingFee: '30000.00',
  totalAmount: '130000.00',
  status: 'PENDING',
  paymentMethod: 'COD',
  paymentStatus: 'UNPAID',
  expiresAt: null,
  confirmedAt: null,
  paidAt: null,
  bankTransfer: null,
  refund: null,
  cancelledAt: null,
  cancelReason: null,
  createdAt: '2026-12-20T00:00:00Z',
  items: [
    { id: 'i1', artworkId: A, artwork: { title: 'Gà', slug: 'ga' }, quantity: 1, unitPrice: '100000.00', lineTotal: '100000.00' },
  ],
  ...extra,
})

const preview: OrderPreview = {
  checkoutGroups: [
    {
      workshopId: 'ws-a',
      workshopName: 'Xưởng A',
      acceptsBankTransfer: true,
      items: [{ artworkId: A, quantity: 1 }],
      subtotal: '100000.00',
      shippingFee: '30000.00',
      totalAmount: '130000.00',
    },
    {
      workshopId: 'ws-b',
      workshopName: 'Xưởng B',
      acceptsBankTransfer: true,
      items: [{ artworkId: B, quantity: 10 }],
      subtotal: '1000000.00',
      shippingFee: '0.00',
      totalAmount: '1000000.00',
    },
  ],
  rfqItems: [{ artworkId: C, quantity: 2 }],
  unavailable: [],
}

const receiver = {
  receiverName: 'Nguyễn An',
  receiverPhone: '0912345678',
  deliveryAddress: 'Hà Nội',
  paymentMethod: 'COD' as const,
}

const transferInfo: NonNullable<Order['bankTransfer']> = {
  ready: true,
  overdue: false,
  qr: 'data:image/png;base64,AA==',
  payBy: '2026-12-22T00:00:00Z',
  confirmBy: '2026-12-24T00:00:00Z',
  bank: { name: 'Ngân hàng Mẫu', accountNumber: '001234', accountHolder: 'LANG TRANH' },
  amount: '130000.00',
  content: 'VC-1',
  instructions: 'Chuyển đúng tổng tiền',
}

function httpError(status: number, data: object) {
  return new AxiosError('fail', undefined, undefined, undefined, { status, data } as AxiosResponse)
}

function signIn(role: UserRole | null) {
  useAuthStore.setState({
    accessToken: role ? 'tok' : null,
    user: role && {
      id: 'u1',
      email: 'a@example.org',
      fullName: 'Nguyễn An',
      role,
      status: 'ACTIVE',
      mustChangePassword: false,
      createdAt: '',
      updatedAt: '',
    },
  })
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/artworks', element: <CartDrawer /> },
      { path: '/login', element: <p>Trang đăng nhập</p> },
      { path: '/buyer/rfqs/new', element: <p>Trang RFQ</p> },
      { path: '/buyer/orders/:id', element: <OrderDetailPage /> },
      { path: '/artisan/orders/:id', element: <OrderDetailPage /> },
      { path: '/admin/orders/:id', element: <OrderDetailPage /> },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  useCartStore.getState().clear()
  signIn(UserRole.BUYER)
})
afterEach(() => vi.restoreAllMocks())

describe('Đặt mua từ giỏ', () => {
  beforeEach(() => {
    vi.spyOn(artworksApi, 'byIds').mockResolvedValue({
      items: [artwork(A, 'Gà'), artwork(B, 'Lợn'), artwork(C, 'Cá')],
      meta: { page: 1, limit: 3, total: 3, totalPages: 1 },
    })
    vi.spyOn(ordersApi, 'preview').mockImplementation((items) => {
      const ids = new Set(items.map((i) => i.artworkId))
      return Promise.resolve({
        ...preview,
        checkoutGroups: preview.checkoutGroups.filter((g) => ids.has(g.items[0].artworkId)),
      })
    })
    const cart = useCartStore.getState()
    cart.addItem(A, 1)
    cart.addItem(B, 10)
    cart.addItem(C, 2)
    cart.openCart()
  })

  async function openCheckout(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: /Tiến hành đặt mua/ }))
    await screen.findByLabelText('Số điện thoại')
  }

  it('đưa khách chưa đăng nhập tới trang đăng nhập và giữ nguyên giỏ', async () => {
    signIn(null)
    const user = userEvent.setup()
    const router = renderAt('/artworks?page=2')
    await user.click(await screen.findByRole('button', { name: /Tiến hành đặt mua/ }))
    expect(router.state.location.pathname).toBe('/login')
    expect(new URLSearchParams(router.state.location.search).get('redirect')).toBe('/artworks?page=2')
    expect(useCartStore.getState().items).toHaveLength(3)
  })

  it('mã tranh không hợp lệ trong giỏ được báo không còn trưng bày', async () => {
    const cart = useCartStore.getState()
    cart.clear()
    cart.addItem(A, 1)
    cart.addItem('art-03', 2)
    renderAt('/artworks')
    expect(await screen.findByText('Gà')).toBeInTheDocument()
    expect(screen.getByText(/không còn trưng bày/)).toBeInTheDocument()
    expect(artworksApi.byIds).not.toHaveBeenCalledWith(expect.arrayContaining(['art-03']))
  })

  it('không cho chọn chuyển khoản khi có xưởng chưa khai tài khoản', async () => {
    vi.mocked(ordersApi.preview).mockResolvedValue({
      ...preview,
      checkoutGroups: [preview.checkoutGroups[0], { ...preview.checkoutGroups[1], acceptsBankTransfer: false }],
    })
    const user = userEvent.setup()
    renderAt('/artworks')
    await openCheckout(user)
    expect(screen.getByRole('radio', { name: 'Chuyển khoản' })).toBeDisabled()
    expect(screen.getByText(/Xưởng B chưa nhận chuyển khoản/)).toBeInTheDocument()
  })

  it('chọn chuyển khoản: đặt xong thấy ngay mã QR và tài khoản của từng xưởng', async () => {
    const create = vi
      .spyOn(ordersApi, 'create')
      .mockResolvedValueOnce(order({ paymentMethod: 'BANK_TRANSFER', bankTransfer: transferInfo }))
      .mockResolvedValueOnce(
        order({
          id: 'order-2',
          orderCode: 'VC-2',
          workshop: { name: 'Xưởng B', slug: 'b' },
          paymentMethod: 'BANK_TRANSFER',
          bankTransfer: {
            ...transferInfo,
            content: 'VC-2',
            bank: { name: 'Ngân hàng Khác', accountNumber: '998877', accountHolder: 'XUONG B' },
          },
        }),
      )
    const user = userEvent.setup()
    renderAt('/artworks')
    await openCheckout(user)
    await user.type(screen.getByLabelText('Số điện thoại'), '0912345678')
    await user.type(screen.getByLabelText('Địa chỉ giao tranh'), 'Số 1 Hà Nội')
    await user.click(screen.getByRole('radio', { name: 'Chuyển khoản' }))
    await user.click(screen.getByRole('button', { name: 'Xác nhận đặt mua' }))

    expect(await screen.findAllByAltText(/Mã VietQR/)).toHaveLength(2)
    for (const text of ['Ngân hàng Mẫu', '001234', 'LANG TRANH', 'Ngân hàng Khác', '998877', 'XUONG B'])
      expect(screen.getByText(text)).toBeInTheDocument()
    expect(create.mock.calls[0][0]).toMatchObject({ paymentMethod: 'BANK_TRANSFER' })
  })

  it('không cho nghệ nhân đặt mua', async () => {
    signIn(UserRole.ARTISAN)
    renderAt('/artworks')
    expect(await screen.findByRole('button', { name: /Tiến hành đặt mua/ })).toBeDisabled()
    expect(screen.getByText(/Chỉ tài khoản khách mua/)).toBeInTheDocument()
  })

  it('hiện phí theo từng xưởng, chặn số điện thoại sai, tạo mỗi xưởng một đơn', async () => {
    const create = vi
      .spyOn(ordersApi, 'create')
      .mockResolvedValueOnce(order())
      .mockResolvedValueOnce(
        order({ id: 'order-2', orderCode: 'VC-2', workshop: { name: 'Xưởng B', slug: 'b' }, totalAmount: '1000000.00' }),
      )
    const user = userEvent.setup()
    renderAt('/artworks')
    await openCheckout(user)

    expect(within(screen.getByRole('region', { name: 'Đơn của Xưởng A' })).getByText(/^30\.000/)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Đơn của Xưởng B' })).getByText('Miễn phí')).toBeInTheDocument()
    expect(screen.getByText(/Chỉ nhận đặt sỉ/)).toBeInTheDocument()

    expect(screen.getByText('Tổng thanh toán')).toHaveTextContent(/1\.130\.000/)
    const submit = screen.getByRole('button', { name: 'Xác nhận đặt mua' })
    await user.type(screen.getByLabelText('Số điện thoại'), 'abc')
    await user.type(screen.getByLabelText('Địa chỉ giao tranh'), 'Số 1 Hà Nội')
    await user.click(submit)
    expect(await screen.findByText(/Số điện thoại không hợp lệ/)).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('Số điện thoại'))
    await user.type(screen.getByLabelText('Số điện thoại'), '0912 345 678')
    await user.dblClick(submit)

    expect(await screen.findByText('Mã đơn: VC-1')).toBeInTheDocument()
    expect(screen.getByText('Mã đơn: VC-2')).toBeInTheDocument()
    expect(create).toHaveBeenCalledTimes(2)
    expect(create.mock.calls[0][0]).toMatchObject({
      receiverPhone: '0912345678',
      paymentMethod: 'COD',
      items: [{ artworkId: A, quantity: 1 }],
    })
    expect(create.mock.calls[0][1]).not.toBe(create.mock.calls[1][1])
    // Tranh chỉ đặt sỉ vẫn nằm trong giỏ
    expect(useCartStore.getState().items).toEqual([{ artworkId: C, quantity: 2 }])
  })

  it('một xưởng lỗi: báo rõ, chỉ giữ lại tranh chưa đặt được và dùng lại khoá khi thử lại', async () => {
    const create = vi
      .spyOn(ordersApi, 'create')
      .mockResolvedValueOnce(order())
      .mockRejectedValueOnce(httpError(409, { code: 'OUT_OF_STOCK', message: 'Tác phẩm không còn đủ tồn kho' }))
      .mockResolvedValueOnce(order({ id: 'order-2', orderCode: 'VC-2' }))
    const user = userEvent.setup()
    renderAt('/artworks')
    await openCheckout(user)
    await user.type(screen.getByLabelText('Số điện thoại'), '0912345678')
    await user.type(screen.getByLabelText('Địa chỉ giao tranh'), 'Số 1 Hà Nội')
    await user.click(screen.getByRole('button', { name: /Xác nhận đặt mua/ }))

    expect(await screen.findByText(/Xưởng B: Tác phẩm không còn đủ tồn kho/)).toBeInTheDocument()
    expect(screen.getByText(/Đã đặt thành công 1 đơn/)).toBeInTheDocument()
    expect(useCartStore.getState().items.map((i) => i.artworkId)).toEqual([B, C])

    await waitFor(() => expect(screen.getByText('Tổng thanh toán')).toHaveTextContent(/1\.000\.000/))
    const retry = screen.getByRole('button', { name: 'Xác nhận đặt mua' })
    await waitFor(() => expect(retry).toBeEnabled())
    await user.click(retry)
    expect(await screen.findByText('Mã đơn: VC-2')).toBeInTheDocument()
    expect(screen.getByText('Mã đơn: VC-1')).toBeInTheDocument()
    expect(create).toHaveBeenCalledTimes(3)
    expect(create.mock.calls[2][1]).toBe(create.mock.calls[1][1])
  })

  it('không gửi đơn khi giá vừa đổi so với số tiền khách đang thấy', async () => {
    const create = vi.spyOn(ordersApi, 'create')
    const user = userEvent.setup()
    renderAt('/artworks')
    await openCheckout(user)
    await user.type(screen.getByLabelText('Số điện thoại'), '0912345678')
    await user.type(screen.getByLabelText('Địa chỉ giao tranh'), 'Số 1 Hà Nội')
    vi.mocked(ordersApi.preview).mockResolvedValue({
      ...preview,
      checkoutGroups: [{ ...preview.checkoutGroups[0], subtotal: '200000.00', totalAmount: '230000.00' }],
    })
    await user.click(screen.getByRole('button', { name: /Xác nhận đặt mua/ }))
    expect(await screen.findByText(/vừa thay đổi/)).toBeInTheDocument()
    expect(screen.getByText('Tổng thanh toán')).toHaveTextContent(/230\.000/)
    expect(create).not.toHaveBeenCalled()
  })
})

describe('Khoá chống trùng đơn', () => {
  const group = preview.checkoutGroups[0]

  it('giữ khoá khi mất mạng, bỏ khoá khi đặt xong', async () => {
    const create = vi
      .spyOn(ordersApi, 'create')
      .mockRejectedValueOnce(new AxiosError('Network Error'))
      .mockResolvedValue(order())
    await expect(placeOrder('u1', group, receiver)).rejects.toThrow('Không kết nối được máy chủ')
    await placeOrder('u1', group, receiver)
    await placeOrder('u1', group, receiver)
    const keys = create.mock.calls.map((call) => call[1])
    expect(keys[1]).toBe(keys[0])
    expect(keys[2]).not.toBe(keys[0])
    expect(keys[0]).toMatch(/^[0-9a-f]{32}$/)
  })

  it('tạo đơn mới khi khoá cũ trỏ tới đơn đã huỷ', async () => {
    const create = vi
      .spyOn(ordersApi, 'create')
      .mockResolvedValueOnce(order({ status: 'CANCELLED' }))
      .mockResolvedValueOnce(order({ id: 'order-9' }))
    expect((await placeOrder('u1', group, receiver)).id).toBe('order-9')
    expect(create.mock.calls[0][1]).not.toBe(create.mock.calls[1][1])
  })

  it('báo đơn trước đã được ghi nhận khi khách đổi thông tin rồi gửi lại', async () => {
    vi.spyOn(ordersApi, 'create').mockRejectedValue(httpError(409, { code: 'IDEMPOTENCY_CONFLICT' }))
    await expect(placeOrder('u1', group, receiver)).rejects.toThrow(/đã được ghi nhận/)
  })
})

it.each([
  ['0912 345 678', '0912345678'],
  ['+84 912.345.678', '+84912345678'],
  ['024 3825 1234', '02438251234'],
  ['abc', null],
  ['12345', null],
  ['0000000000', null],
])('số điện thoại %s', (input, expected) => {
  const result = checkoutSchema.safeParse({ ...receiver, receiverPhone: input })
  expect(result.success ? result.data.receiverPhone : null).toBe(expected)
})

describe('Trang chi tiết đơn', () => {
  it('khách huỷ đơn chờ xác nhận sau khi xác nhận lại', async () => {
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(order())
    const cancel = vi.spyOn(ordersApi, 'cancel').mockResolvedValue(order({ status: 'CANCELLED' }))
    const user = userEvent.setup()
    renderAt('/buyer/orders/order-1')
    expect(await screen.findByText('Chờ xác nhận')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xác nhận đơn' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Huỷ đơn' }))
    expect(cancel).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Xác nhận huỷ' }))
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('mine', 'order-1', 'PENDING', undefined))
  })

  it('khách xem lại được mã QR khi đơn chờ xác nhận, và được nhắc đừng huỷ nếu đã chuyển tiền', async () => {
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(
      order({ paymentMethod: 'BANK_TRANSFER', expiresAt: transferInfo.payBy, bankTransfer: transferInfo }),
    )
    const user = userEvent.setup()
    renderAt('/buyer/orders/order-1')
    expect(await screen.findByText('001234')).toBeInTheDocument()
    expect(screen.getByAltText(/Mã VietQR/)).toBeInTheDocument()
    expect(screen.getByText(/Chuyển trước/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sao chép nội dung' })).toBeInTheDocument()
    expect(screen.queryByText(/Xưởng cần xác nhận/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Huỷ đơn' }))
    expect(screen.getByText(/đã chuyển khoản thì đừng huỷ/)).toBeInTheDocument()
  })

  it('quá hạn chuyển thì cảnh báo và cho số điện thoại xưởng, không hiện tài khoản', async () => {
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(
      order({
        paymentMethod: 'BANK_TRANSFER',
        workshop: { name: 'Xưởng A', slug: 'xuong-a', contactPhone: '0987654321' },
        bankTransfer: {
          ...transferInfo,
          ready: false,
          overdue: true,
          bank: null,
          qr: null,
          instructions: 'Đã quá hạn chuyển khoản',
        },
      }),
    )
    renderAt('/buyer/orders/order-1')
    expect(await screen.findByRole('alert')).toHaveTextContent(/Đã quá hạn chuyển khoản.*Hạn đối soát/)
    expect(screen.getAllByRole('link', { name: '0987654321' })[0]).toHaveAttribute('href', 'tel:0987654321')
    expect(screen.queryByAltText(/Mã VietQR/)).not.toBeInTheDocument()
  })

  it('xưởng xác nhận đơn chuyển khoản bằng một bước ghi nhận tiền kèm mã giao dịch', async () => {
    signIn(UserRole.ARTISAN)
    vi.spyOn(traceabilityApi, 'mine').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 50, total: 0, totalPages: 1 },
    })
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(
      order({ paymentMethod: 'BANK_TRANSFER', bankTransfer: transferInfo }),
    )
    const pay = vi.spyOn(ordersApi, 'confirmPayment').mockResolvedValue(order())
    const user = userEvent.setup()
    renderAt('/artisan/orders/order-1')
    await user.click(await screen.findByRole('button', { name: 'Xác nhận đã nhận tiền' }))
    expect(screen.queryByRole('button', { name: 'Xác nhận đơn' })).not.toBeInTheDocument()
    expect(screen.getByText(/Khách cần chuyển khoản trước/)).toBeInTheDocument()
    const done = screen.getByRole('button', { name: 'Đã nhận đủ tiền' })
    expect(done).toBeDisabled()
    await user.type(screen.getByLabelText('Mã giao dịch ngân hàng'), 'FT001')
    await user.click(done)
    await waitFor(() =>
      expect(pay).toHaveBeenCalledWith('order-1', { receivedAmount: '130000.00', reference: 'FT001' }),
    )
  })

  it('báo lỗi và tải lại đơn khi trạng thái vừa bị đổi', async () => {
    signIn(UserRole.ARTISAN)
    vi.spyOn(traceabilityApi, 'mine').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 50, total: 0, totalPages: 1 },
    })
    const byId = vi.spyOn(ordersApi, 'byId').mockResolvedValue(order())
    vi.spyOn(ordersApi, 'advance').mockRejectedValue(httpError(409, { message: 'Trạng thái đơn không phù hợp' }))
    const user = userEvent.setup()
    renderAt('/artisan/orders/order-1')
    await user.click(await screen.findByRole('button', { name: 'Xác nhận đơn' }))
    expect(await screen.findByText('Trạng thái đơn không phù hợp')).toBeInTheDocument()
    expect(byId).toHaveBeenCalledTimes(2)
  })

  const baseRefund: NonNullable<Order['refund']> = {
    id: 'refund-1',
    status: 'PENDING_ADMIN',
    reason: 'Tranh bị rách',
    requestedAt: '2026-12-21T00:00:00Z',
    bank: { bin: '970436', name: 'Vietcombank', accountNumber: '0123456789', accountHolder: 'NGUYEN VAN AN' },
    transferContent: null,
    transferQr: null,
    evidenceImages: [{ id: 'ev-1', url: '/api/orders/order-1/refunds/refund-1/images/ev-1' }],
    forwardedAt: null,
    adminNote: null,
    workshopSubmittedAt: null,
    workshopNote: null,
    reference: null,
    goodsReturned: false,
    proofImages: [],
    resolvedAt: null,
    rejection: null,
    amount: null,
  }

  it('khách yêu cầu hoàn tiền bắt buộc nhập tài khoản ngân hàng và tải ảnh minh chứng', async () => {
    vi.spyOn(workshopsApi, 'banks').mockResolvedValue([{ bin: '970436', name: 'Vietcombank' }])
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(order({ status: 'DELIVERED', paymentStatus: 'PAID' }))
    const request = vi.spyOn(ordersApi, 'requestRefund').mockResolvedValue(order({ refund: baseRefund }))
    const user = userEvent.setup()
    renderAt('/buyer/orders/order-1')

    await user.click(await screen.findByRole('button', { name: 'Yêu cầu hoàn tiền' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Lý do hoàn tiền'), 'Tranh bị rách')
    await user.selectOptions(within(dialog).getByLabelText('Ngân hàng'), '970436')
    await user.type(within(dialog).getByLabelText('Số tài khoản'), '0123456789')
    await user.type(within(dialog).getByLabelText('Tên chủ tài khoản'), 'Nguyễn Văn An')

    // Chưa tải ảnh minh chứng thì báo lỗi và không gửi API
    await user.click(within(dialog).getByRole('button', { name: 'Gửi yêu cầu hoàn tiền' }))
    expect(await within(dialog).findByText(/ít nhất 1 ảnh minh chứng/)).toBeInTheDocument()
    expect(request).not.toHaveBeenCalled()

    const file = new File(['img'], 'evidence.png', { type: 'image/png' })
    const input = dialog.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, file)
    await user.click(within(dialog).getByRole('button', { name: 'Gửi yêu cầu hoàn tiền' }))

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('order-1', {
        reason: 'Tranh bị rách',
        bankBin: '970436',
        bankAccountNumber: '0123456789',
        bankAccountHolder: 'Nguyễn Văn An',
        files: [file],
      }),
    )
  })

  it('ban quản lý xem ảnh minh chứng và chuyển yêu cầu hoàn tiền sang xưởng', async () => {
    signIn(UserRole.ADMIN)
    vi.spyOn(ordersApi, 'refundImageUrl').mockResolvedValue('blob:evidence-1')
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(
      order({ status: 'DELIVERED', paymentStatus: 'PAID', refund: baseRefund }),
    )
    const forward = vi.spyOn(ordersApi, 'forwardRefund').mockResolvedValue(
      order({
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        refund: { ...baseRefund, status: 'AWAITING_WORKSHOP', forwardedAt: '2026-12-21T01:00:00Z' },
      }),
    )
    const user = userEvent.setup()
    renderAt('/admin/orders/order-1')

    expect(await screen.findByText('0123456789')).toBeInTheDocument()
    expect(await screen.findByAltText('Ảnh minh chứng của khách 1')).toHaveAttribute('src', 'blob:evidence-1')
    await user.type(screen.getByLabelText('Ghi chú gửi xưởng (không bắt buộc)'), 'Hoàn sớm cho khách')
    await user.click(screen.getByRole('button', { name: /Chấp nhận & chuyển xưởng hoàn tiền/ }))
    await waitFor(() => expect(forward).toHaveBeenCalledWith('order-1', 'refund-1', 'Hoàn sớm cho khách'))
  })

  it('xưởng thấy tài khoản khách + VietQR và gửi thông tin giao dịch hoàn tiền lên ban quản lý', async () => {
    signIn(UserRole.ARTISAN)
    vi.spyOn(ordersApi, 'refundImageUrl').mockResolvedValue('blob:evidence-1')
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(
      order({
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        refund: {
          ...baseRefund,
          status: 'AWAITING_WORKSHOP',
          forwardedAt: '2026-12-21T01:00:00Z',
          adminNote: 'Hoàn sớm cho khách',
          transferContent: 'HOAN VC-1',
          transferQr: 'data:image/png;base64,QR==',
        },
      }),
    )
    const submit = vi.spyOn(ordersApi, 'submitWorkshopRefund').mockResolvedValue(order())
    const user = userEvent.setup()
    renderAt('/artisan/orders/order-1')

    expect(await screen.findByAltText('Mã VietQR hoàn tiền cho khách')).toBeInTheDocument()
    expect(screen.getByText('HOAN VC-1')).toBeInTheDocument()
    const sendBtn = screen.getByRole('button', { name: /Gửi thông tin giao dịch lên Ban quản lý/ })
    expect(sendBtn).toBeDisabled()

    await user.type(screen.getByLabelText('Mã giao dịch hoàn tiền'), 'FT-HOAN-1')
    await user.type(screen.getByLabelText('Ghi chú giao dịch (không bắt buộc)'), 'Đã chuyển VCB')
    await user.click(screen.getByLabelText('Xưởng đã nhận lại tranh từ khách'))
    expect(sendBtn).toBeDisabled()
    const file = new File(['proof'], 'proof.png', { type: 'image/png' })
    await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, file)
    expect(sendBtn).toBeEnabled()
    await user.click(sendBtn)

    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith('order-1', 'refund-1', {
        reference: 'FT-HOAN-1',
        note: 'Đã chuyển VCB',
        goodsReturned: true,
        files: [file],
      }),
    )
  })

  it('ban quản lý duyệt thông tin giao dịch xưởng gửi lên để hoàn tất hoàn tiền', async () => {
    signIn(UserRole.ADMIN)
    vi.spyOn(ordersApi, 'refundImageUrl').mockResolvedValue('blob:proof-1')
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(
      order({
        status: 'DELIVERED',
        paymentStatus: 'PAID',
        refund: {
          ...baseRefund,
          status: 'WORKSHOP_SUBMITTED',
          forwardedAt: '2026-12-21T01:00:00Z',
          workshopSubmittedAt: '2026-12-21T02:00:00Z',
          workshopNote: 'Đã chuyển VCB',
          reference: 'FT-HOAN-1',
          goodsReturned: false,
          proofImages: [{ id: 'pr-1', url: '/api/orders/order-1/refunds/refund-1/images/pr-1' }],
        },
      }),
    )
    const resolve = vi.spyOn(ordersApi, 'resolveRefund').mockResolvedValue(order())
    const user = userEvent.setup()
    renderAt('/admin/orders/order-1')

    expect(await screen.findByText('FT-HOAN-1')).toBeInTheDocument()
    expect(await screen.findByAltText('Ảnh biên lai chuyển khoản của xưởng 1')).toHaveAttribute('src', 'blob:proof-1')
    const done = screen.getByRole('button', { name: /Duyệt & hoàn tất hoàn tiền/ })
    expect(done).toBeDisabled()
    await user.click(screen.getByLabelText('Xác nhận xưởng đã nhận lại tranh'))
    await user.click(done)
    await waitFor(() =>
      expect(resolve).toHaveBeenCalledWith('order-1', 'refund-1', {
        refundedAmount: '130000.00',
        reference: 'FT-HOAN-1',
        goodsReturned: true,
      }),
    )
  })

  it('khách thấy đúng mã lô và ảnh QR của tranh đã mua, bấm mở popup xem QR lớn', async () => {
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(
      order({
        items: [
          {
            id: 'i1',
            artworkId: A,
            artwork: { title: 'Gà Đại Cát', slug: 'ga-dai-cat' },
            batchId: 'batch-1',
            batch: {
              id: 'batch-1',
              batchCode: 'DH-2026-003',
              status: 'COMPLETED',
              completedAt: '2026-10-20T00:00:00Z',
              publicVisible: true,
              qr: 'data:image/png;base64,QRDATA==',
            },
            quantity: 1,
            unitPrice: '390000.00',
            lineTotal: '390000.00',
          },
        ],
      }),
    )
    const user = userEvent.setup()
    renderAt('/buyer/orders/order-1')

    expect(await screen.findByText('DH-2026-003')).toBeInTheDocument()
    expect(screen.getByAltText('Mã QR lô DH-2026-003 của Gà Đại Cát')).toHaveAttribute(
      'src',
      'data:image/png;base64,QRDATA==',
    )
    expect(screen.getByRole('link', { name: /Xem nhật ký nguồn gốc/i })).toHaveAttribute(
      'href',
      '/trace/DH-2026-003',
    )

    await user.click(screen.getByRole('button', { name: 'Xem mã QR lô DH-2026-003' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByAltText('Mã QR truy xuất lô DH-2026-003')).toHaveAttribute(
      'src',
      'data:image/png;base64,QRDATA==',
    )
    expect(within(dialog).getByRole('link', { name: /Mở trang truy xuất/i })).toHaveAttribute(
      'href',
      '/trace/DH-2026-003',
    )
  })

  it('nghệ nhân chọn và gắn lô sản xuất cho tranh trong đơn khi đơn chưa giao', async () => {
    signIn(UserRole.ARTISAN)
    vi.spyOn(ordersApi, 'byId').mockResolvedValue(order())
    vi.spyOn(traceabilityApi, 'mine').mockResolvedValue({
      items: [
        {
          id: 'batch-99',
          artworkId: A,
          batchCode: 'DH-2026-099',
          quantity: 50,
          status: 'COMPLETED',
          startedAt: null,
          completedAt: '2026-10-20T00:00:00Z',
          publicVisible: true,
          createdAt: '2026-10-01T00:00:00Z',
        },
      ],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    })
    const assign = vi.spyOn(ordersApi, 'assignItemBatch').mockResolvedValue(order())
    const user = userEvent.setup()
    renderAt('/artisan/orders/order-1')

    const select = await screen.findByLabelText('Chọn lô sản xuất cho Gà')
    await user.selectOptions(select, 'batch-99')
    await waitFor(() => expect(assign).toHaveBeenCalledWith('order-1', 'i1', 'batch-99'))
  })
})
