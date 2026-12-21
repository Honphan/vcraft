import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { SHOWCASE_ARTWORKS } from '@/data/dongHoShowcase'
import type { Artwork } from '@/types/api'
import { useCartStore } from '@/stores/cart.store'
import { useArtwork } from '../hooks'
import ArtworkDetailPage from './ArtworkDetailPage'

vi.mock('../hooks', () => ({ useArtwork: vi.fn() }))

const artwork: Artwork = {
  ...SHOWCASE_ARTWORKS[0],
  saleEnabled: true,
  stockQuantity: 30,
  workshop: { id: 'ws', slug: 'xuong', name: 'Xưởng', approvalStatus: 'APPROVED' },
}

function setArtwork(value: Artwork) {
  vi.mocked(useArtwork).mockReturnValue({ data: value, isPending: false } as ReturnType<
    typeof useArtwork
  >)
}

function Detail() {
  return (
    <MemoryRouter initialEntries={[`/artworks/${artwork.slug}`]}>
      <Routes>
        <Route path="/artworks/:slug" element={<ArtworkDetailPage />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('ArtworkDetailPage', () => {
  afterEach(() => vi.resetAllMocks())
  beforeEach(() => useCartStore.getState().clear())

  it('giảm ngay từ số lượng hiển thị sau khi tồn kho mới nhỏ hơn lựa chọn trước', () => {
    setArtwork(artwork)
    const { rerender } = render(<Detail />)
    for (let i = 1; i < 20; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Tăng số lượng chọn mua' }))
    }
    expect(screen.getByText('20')).toBeInTheDocument()

    setArtwork({ ...artwork, stockQuantity: 3 })
    rerender(<Detail />)
    expect(screen.getByText('3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Giảm số lượng chọn mua' }))
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('ẩn nút mua khi hết kho và giữ đường dẫn yêu cầu báo giá', () => {
    setArtwork({ ...artwork, stockQuantity: 0 })
    render(<Detail />)
    expect(screen.queryByRole('button', { name: 'Thêm vào giỏ hàng' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lưu mẫu để báo giá' }))
    expect(useCartStore.getState().items).toEqual([{ artworkId: artwork.id, quantity: 1 }])
    expect(screen.getByRole('link', { name: 'Yêu cầu báo giá mua sỉ' })).toHaveAttribute(
      'href',
      `/buyer/rfqs/new?artworkId=${encodeURIComponent(artwork.id)}`,
    )
  })
})
