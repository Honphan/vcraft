import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RfqCreatePage from './pages/RfqCreatePage'

const ARTWORK_ID = '3f0c1b52-6a0e-4c0f-9a51-0d6a4b1f2c11'
const { createRfq, artworksQuery } = vi.hoisted(() => ({
  createRfq: vi.fn(),
  artworksQuery: { current: {} as { data?: unknown } },
}))

vi.mock('./hooks', () => ({
  useCreateRfq: () => ({ mutateAsync: createRfq, isPending: false }),
}))
vi.mock('@/features/artworks/hooks', () => ({
  useArtworksByIds: () => artworksQuery.current,
}))

const page = (url: string) => (
  <MemoryRouter initialEntries={[url]}>
    <RfqCreatePage />
  </MemoryRouter>
)

describe('Tạo yêu cầu báo giá', () => {
  beforeEach(() => {
    createRfq.mockReset().mockResolvedValue({ id: 'rfq-1' })
    artworksQuery.current = {}
  })

  it('gửi được yêu cầu khi không chọn mẫu tranh', async () => {
    const user = userEvent.setup()
    render(page('/buyer/rfqs/new'))

    await user.type(screen.getByLabelText('Tiêu đề'), 'Đặt in 100 tranh Gà mái')
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))

    await waitFor(() => expect(createRfq).toHaveBeenCalledTimes(1))
    expect(createRfq.mock.calls[0][0].artworkId).toBeUndefined()
  })

  it('điền sẵn form và gắn mẫu tranh khi dữ liệu tranh tải xong sau form', async () => {
    const user = userEvent.setup()
    const url = `/buyer/rfqs/new?items=${ARTWORK_ID}:5`
    const view = render(page(url))
    expect(screen.getByLabelText('Tiêu đề')).toHaveValue('')

    artworksQuery.current = {
      data: { items: [{ id: ARTWORK_ID, slug: 'ga-mai', title: 'Gà mái', displayPrice: '100000' }] },
    }
    view.rerender(page(url))

    await waitFor(() =>
      expect(screen.getByLabelText('Tiêu đề')).toHaveValue('Yêu cầu báo giá in sỉ: Gà mái'),
    )
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    await waitFor(() => expect(createRfq).toHaveBeenCalledTimes(1))
    expect(createRfq.mock.calls[0][0]).toMatchObject({ artworkId: ARTWORK_ID, quantity: 5 })
  })
})
