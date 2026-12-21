import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { SHOWCASE_ARTWORKS } from '@/data/dongHoShowcase'
import type { Artwork } from '@/types/api'
import { artworksApi } from '../api'
import { ArtworkSalesPanel } from './ArtworkSalesPanel'

const artwork: Artwork = {
  ...SHOWCASE_ARTWORKS[0],
  id: '11111111-1111-4111-8111-111111111111',
  displayPrice: null,
  saleEnabled: false,
  stockQuantity: 8,
}

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ArtworkSalesPanel artwork={artwork} />
    </QueryClientProvider>,
  )
}

describe('ArtworkSalesPanel', () => {
  afterEach(() => vi.restoreAllMocks())

  it('chặn bật bán thiếu giá, sau đó gửi đúng giá mới và cờ bán', async () => {
    const update = vi.spyOn(artworksApi, 'updateSales').mockResolvedValue(artwork)
    renderPanel()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Bật bán trực tiếp' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lưu giá và trạng thái bán' }))
    expect(
      await screen.findByText('Sản phẩm bán trực tiếp phải có giá lớn hơn 0'),
    ).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Giá trưng bày / bán trực tiếp (VND)'), {
      target: { value: '125000.50' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu giá và trạng thái bán' }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(artwork.id, {
        displayPrice: 125000.5,
        saleEnabled: true,
      }),
    )
  })

  it('cho bỏ giá khi đã tắt bán, không gửi tồn kho trong PATCH thông tin', async () => {
    const update = vi.spyOn(artworksApi, 'updateSales').mockResolvedValue(artwork)
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: 'Lưu giá và trạng thái bán' }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(artwork.id, {
        displayPrice: null,
        saleEnabled: false,
      }),
    )
  })

  it('điều chỉnh kho bằng delta âm và xóa số lượng đã nhập sau thành công', async () => {
    const adjust = vi
      .spyOn(artworksApi, 'adjustInventory')
      .mockResolvedValue({ ...artwork, stockQuantity: 5 })
    renderPanel()
    const input = screen.getByLabelText('Số lượng tăng / giảm')
    fireEvent.change(input, { target: { value: '-3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng điều chỉnh kho' }))
    await waitFor(() => expect(adjust).toHaveBeenCalledWith(artwork.id, { delta: -3 }))
    await waitFor(() => expect(input).toHaveValue(null))
  })

  it('không tự gửi lại delta khi server báo kho không đủ', async () => {
    const adjust = vi.spyOn(artworksApi, 'adjustInventory').mockRejectedValue({
      response: { status: 409, data: { message: 'Tồn kho không đủ' } },
    })
    const errorToast = vi.spyOn(toast, 'error')
    renderPanel()
    const input = screen.getByLabelText('Số lượng tăng / giảm')
    fireEvent.change(input, { target: { value: '-10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng điều chỉnh kho' }))
    await waitFor(() => expect(errorToast).toHaveBeenCalled())
    expect(adjust).toHaveBeenCalledTimes(1)
    expect(input).toHaveValue(-10)
  })

  it.each(['0', '1.5'])('không gửi điều chỉnh kho không hợp lệ: %s', async (delta) => {
    const adjust = vi.spyOn(artworksApi, 'adjustInventory').mockResolvedValue(artwork)
    renderPanel()
    fireEvent.change(screen.getByLabelText('Số lượng tăng / giảm'), { target: { value: delta } })
    fireEvent.click(screen.getByRole('button', { name: 'Áp dụng điều chỉnh kho' }))
    expect(
      await screen.findByText(
        delta === '0' ? 'Số lượng điều chỉnh phải khác 0' : 'Số lượng phải là số nguyên',
      ),
    ).toBeInTheDocument()
    expect(adjust).not.toHaveBeenCalled()
  })
})
