import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { workshopsApi } from '@/features/workshops/api'
import type { Artwork } from '@/types/api'
import { artworksApi } from './api'
import ArtworkFormPage from './pages/ArtworkFormPage'

const image = (name: string) => new File(['anh'], name, { type: 'image/webp' })

function renderNewArtwork() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: '/artisan/artworks/new', element: <ArtworkFormPage /> },
      { path: '/artisan/artworks/:id/edit', element: <p>Trang sửa</p> },
    ],
    { initialEntries: ['/artisan/artworks/new'] },
  )
  render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

describe('Thêm tác phẩm kèm ảnh', () => {
  beforeEach(() => {
    let n = 0
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${n++}`)
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    vi.spyOn(workshopsApi, 'mine').mockRejectedValue(new Error('offline'))
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function fillAndSave() {
    fireEvent.change(screen.getByLabelText('Tên tranh'), { target: { value: 'Đám cưới chuột' } })
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: [image('a.webp'), image('b.webp'), image('c.webp')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ ảnh 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lưu tác phẩm' }))
  }

  it('tạo tác phẩm rồi tải các ảnh đã chọn, trừ ảnh đã bỏ', async () => {
    vi.spyOn(artworksApi, 'create').mockResolvedValue({ id: 'tranh-1' } as Artwork)
    const upload = vi.spyOn(artworksApi, 'uploadImages').mockResolvedValue([])
    const router = renderNewArtwork()
    fillAndSave()

    expect(await screen.findByText('Trang sửa')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/artisan/artworks/tranh-1/edit')
    expect(upload.mock.calls[0][0]).toBe('tranh-1')
    expect(upload.mock.calls[0][1].map((f) => f.name)).toEqual(['a.webp', 'c.webp'])
  })

  it('tải ảnh lỗi vẫn sang trang sửa và chỉ tạo một tác phẩm', async () => {
    const create = vi.spyOn(artworksApi, 'create').mockResolvedValue({ id: 'tranh-1' } as Artwork)
    vi.spyOn(artworksApi, 'uploadImages').mockRejectedValue(new Error('offline'))
    renderNewArtwork()
    fillAndSave()

    await waitFor(() => expect(screen.getByText('Trang sửa')).toBeInTheDocument())
    expect(create).toHaveBeenCalledTimes(1)
  })
})
