import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { rfqsApi } from './api'
import type { Paginated, Rfq } from '@/types/api'
import { RfqStatus } from '@/types/enums'
import InvitationsPage from '@/features/bids/pages/InvitationsPage'
import MyRfqsPage from './pages/MyRfqsPage'

const rfq: Rfq = {
  id: 'rfq-id',
  buyerId: 'buyer-id',
  artworkId: null,
  title: 'Yêu cầu thử',
  description: null,
  quantity: 100,
  requiredDate: null,
  deliveryAddress: null,
  referenceImageUrl: null,
  status: RfqStatus.DRAFT,
  version: 0,
  sentAt: null,
  acceptedAt: null,
  deliveredAt: null,
  createdAt: '2026-12-24T00:00:00.000Z',
}

function pageData(page: number): Paginated<Rfq> {
  return {
    items: [{ ...rfq, id: `rfq-${page}`, title: `Yêu cầu trang ${page}` }],
    meta: { page, limit: 10, total: 11, totalPages: 2 },
  }
}

function renderPage(path: string, element: ReactNode) {
  const router = createMemoryRouter([{ path, element }], {
    initialEntries: [path],
  })
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false } },
        })
      }
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

afterEach(() => {
  vi.restoreAllMocks()
})

it('paginates the buyer RFQ list and fetches later pages', async () => {
  const mine = vi.spyOn(rfqsApi, 'mine').mockImplementation(async ({ page = 1 }) => pageData(page))
  const router = renderPage('/buyer', <MyRfqsPage />)

  expect(await screen.findByText('Yêu cầu trang 1')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Trang sau/i }))

  expect(await screen.findByText('Yêu cầu trang 2')).toBeInTheDocument()
  expect(mine).toHaveBeenLastCalledWith({ page: 2, limit: 10 })
  expect(router.state.location.search).toBe('?page=2')
})

it('paginates the artisan invitation list and fetches later pages', async () => {
  const invited = vi.spyOn(rfqsApi, 'invited').mockImplementation(async ({ page = 1 }) => pageData(page))
  const router = renderPage('/artisan/invitations', <InvitationsPage />)

  expect(await screen.findByText('Yêu cầu trang 1')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Trang sau/i }))

  expect(await screen.findByText('Yêu cầu trang 2')).toBeInTheDocument()
  expect(invited).toHaveBeenLastCalledWith({ page: 2, limit: 10 })
  expect(router.state.location.search).toBe('?page=2')
})
