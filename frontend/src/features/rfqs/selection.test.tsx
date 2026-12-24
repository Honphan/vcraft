import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import type { Bid, Rfq } from '@/types/api'
import { rfqsApi } from './api'
import RfqDetailPage from './pages/RfqDetailPage'

afterEach(() => {
  vi.restoreAllMocks()
})

it('chủ RFQ chỉ lưu khi chia đủ số lượng, không vượt mức chào và phải lưu trước khi sản xuất', async () => {
  const rfq: Rfq = {
    id: 'r',
    buyerId: 'buyer',
    artworkId: null,
    title: 'Tranh đặt riêng',
    quantity: 10,
    status: 'BIDDING',
    version: 3,
    description: null,
    requiredDate: null,
    deliveryAddress: null,
    referenceImageUrl: null,
    sentAt: null,
    acceptedAt: null,
    deliveredAt: null,
    createdAt: '2026-12-01',
  }
  const bids: Bid[] = ['A', 'B'].map((id) => ({
    id,
    rfqId: rfq.id,
    workshopId: id,
    workshop: { id, name: id, slug: id },
    unitPrice: '10000',
    offeredQuantity: 6,
    leadDays: 2,
    status: 'SUBMITTED',
    message: null,
    createdAt: rfq.createdAt,
  }))
  vi.spyOn(rfqsApi, 'byId').mockResolvedValue(rfq)
  vi.spyOn(rfqsApi, 'bids').mockResolvedValue(bids)
  const save = vi.spyOn(rfqsApi, 'select').mockResolvedValue({})
  const router = createMemoryRouter([{ path: '/rfqs/:id', element: <RfqDetailPage /> }], {
    initialEntries: ['/rfqs/r'],
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const [first, second] = await screen.findAllByRole('spinbutton')
  const submit = screen.getByRole('button', { name: 'Lưu phân bổ' })
  fireEvent.change(first, { target: { value: '7' } })
  fireEvent.change(second, { target: { value: '3' } })
  expect(submit).toBeDisabled()
  fireEvent.change(first, { target: { value: '6' } })
  expect(submit).toBeDisabled()
  fireEvent.change(second, { target: { value: '4' } })
  expect(screen.getByRole('button', { name: 'Bắt đầu sản xuất' })).toBeDisabled()
  fireEvent.click(submit)
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith('r', 3, [
      { bidId: 'A', allocatedQuantity: 6 },
      { bidId: 'B', allocatedQuantity: 4 },
    ]),
  )
})
