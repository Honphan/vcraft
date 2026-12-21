import { SHOWCASE_ARTWORKS } from '@/data/dongHoShowcase'
import type { Artwork } from '@/types/api'
import { canBuyArtwork } from './sale-policy'

const buyableArtwork: Artwork = {
  ...SHOWCASE_ARTWORKS[0],
  saleEnabled: true,
  stockQuantity: 5,
  displayPrice: '250000.00',
  workshop: {
    id: 'workshop',
    name: 'Xưởng tranh',
    slug: 'xuong-tranh',
    approvalStatus: 'APPROVED',
  },
}

describe('điều kiện mua trực tiếp', () => {
  it('cho mua tranh trưng bày đã mở bán, còn hàng, giá dương và xưởng được duyệt', () => {
    expect(canBuyArtwork(buyableArtwork)).toBe(true)
  })

  it.each<Partial<Artwork>>([
    { status: 'DRAFT' },
    { status: 'ARCHIVED' },
    { saleEnabled: false },
    { stockQuantity: 0 },
    { displayPrice: null },
    { displayPrice: '0.00' },
    { displayPrice: '-1.00' },
    { displayPrice: 'NaN' },
    { displayPrice: 'Infinity' },
    { workshop: { ...buyableArtwork.workshop!, approvalStatus: 'PENDING' } },
    { workshop: undefined },
  ])('ẩn mua trực tiếp khi thiếu điều kiện: %j', (patch) => {
    expect(canBuyArtwork({ ...buyableArtwork, ...patch })).toBe(false)
  })

  it('không mở bán các mẫu tranh minh họa khi API chưa có dữ liệu', () => {
    expect(SHOWCASE_ARTWORKS.every((artwork) => !canBuyArtwork(artwork))).toBe(true)
  })
})
