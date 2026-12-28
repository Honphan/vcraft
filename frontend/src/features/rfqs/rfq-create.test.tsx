import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RfqCreatePage from './pages/RfqCreatePage'

const ARTWORK_ID = '3f0c1b52-6a0e-4c0f-9a51-0d6a4b1f2c11'
const { createRfq, createRfqs, artworksQuery } = vi.hoisted(() => ({
  createRfq: vi.fn(),
  createRfqs: vi.fn(),
  artworksQuery: { current: {} as { data?: unknown } },
}))

vi.mock('./hooks', () => ({
  useCreateRfq: () => ({ mutateAsync: createRfq, isPending: false }),
  useCreateRfqs: () => ({ mutateAsync: createRfqs, isPending: false }),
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

  it('không hiển thị số bản mặc định hay nút chọn thêm tranh khi báo giá sỉ cho 1 bức tranh', async () => {
    artworksQuery.current = {
      data: {
        items: [
          {
            id: ARTWORK_ID,
            slug: 'khang-tho',
            title: 'Khang Thọ – Bát thanh chúc Tam đa',
            displayPrice: '400000',
            workshop: { id: 'ws-1', slug: 'ws-1', name: 'Nhà tranh Vương Đình Khoa' },
          },
        ],
      },
    }
    render(page(`/buyer/rfqs/new?artworkId=${ARTWORK_ID}`))

    expect(await screen.findByRole('heading', { name: 'Đã chọn 1 mẫu tranh' })).toBeInTheDocument()
    expect(screen.queryByText(/100 bản/)).not.toBeInTheDocument()
    expect(screen.queryByText(/× 100/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Chọn thêm tranh/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Mô tả chi tiết')).not.toHaveValue(expect.stringContaining('100 bản'))
  })

  it('tách mỗi mẫu tranh thành một yêu cầu bằng một lần gọi API', async () => {
    const user = userEvent.setup()
    const second = ARTWORK_ID.replace('3f0c', '4f0c')
    createRfqs.mockReset().mockResolvedValue([])
    artworksQuery.current = {
      data: {
        items: [
          { id: ARTWORK_ID, slug: 'ga-mai', title: 'Gà mái', displayPrice: '100000' },
          { id: second, slug: 'lon-dan', title: 'Lợn đàn', displayPrice: '100000' },
        ],
      },
    }
    render(page(`/buyer/rfqs/new?items=${ARTWORK_ID}:5,${second}:7`))
    await user.click(await screen.findByRole('radio', { name: /Tách thành 2 yêu cầu/ }))
    // Giỏ chỉ chứa tối đa 99 bản, đơn sỉ phải nhập được nhiều hơn
    const quantity = screen.getByRole('spinbutton', { name: 'Số lượng Lợn đàn' })
    await user.clear(quantity)
    await user.click(screen.getByRole('button', { name: 'Lưu 2 bản nháp' }))
    expect(createRfqs).not.toHaveBeenCalled()
    await user.type(quantity, '500')
    await user.click(screen.getByRole('button', { name: 'Lưu 2 bản nháp' }))
    await waitFor(() => expect(createRfqs).toHaveBeenCalledTimes(1))
    expect(createRfqs.mock.calls[0][0]).toMatchObject([
      { artworkId: ARTWORK_ID, quantity: 5 },
      { artworkId: second, quantity: 500, description: expect.stringContaining('× 500 bản') },
    ])
    expect(createRfq).not.toHaveBeenCalled()
  })
})
