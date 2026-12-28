import type { Artwork } from '@/types/api'
import {
  buildCombinedRfqDraft,
  buildPerItemRfqDrafts,
  parseCartRfqItems,
  serializeCartRfqItems,
} from './cartToRfq'

const UUID_1 = '11111111-1111-4111-8111-111111111111'
const UUID_2 = '22222222-2222-4222-8222-222222222222'

function fakeArtwork(id: string, title: string, price = '400000.00'): Artwork {
  return {
    id,
    workshopId: 'ws-01',
    slug: id,
    title,
    theme: 'Chúc tụng',
    story: null,
    paperType: 'Giấy điệp',
    technique: null,
    displayPrice: price,
    saleEnabled: true,
    stockQuantity: 10,
    coverUrl: null,
    status: 'PUBLISHED',
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    workshop: { id: 'ws-01', slug: 'ws-1', name: 'Xưởng Nguyễn Đăng' },
  }
}

describe('cartToRfq', () => {
  it('serialize và parse giữ đủ toàn bộ tranh và số lượng', () => {
    const encoded = serializeCartRfqItems([
      { artworkId: UUID_1, quantity: 5 },
      { artworkId: UUID_2, quantity: 12 },
    ])
    expect(encoded).toBe(`${UUID_1}:5,${UUID_2}:12`)

    const parsed = parseCartRfqItems(new URLSearchParams(`items=${encodeURIComponent(encoded)}`))
    expect(parsed).toEqual([
      { artworkId: UUID_1, quantity: 5 },
      { artworkId: UUID_2, quantity: 12 },
    ])
  })

  it('tương thích ngược tham số ?artworkId=<id>', () => {
    const parsed = parseCartRfqItems(new URLSearchParams(`artworkId=${UUID_1}`))
    expect(parsed).toEqual([{ artworkId: UUID_1, quantity: 100 }])
  })

  it('gộp nhiều tranh từ giỏ vào 1 RFQ không làm rơi tranh thứ 2 trở đi', () => {
    const draft = buildCombinedRfqDraft([
      { artwork: fakeArtwork(UUID_1, 'Đám cưới chuột', '420000.00'), quantity: 5 },
      { artwork: fakeArtwork(UUID_2, 'Gà Đại Cát', '390000.00'), quantity: 8 },
    ])

    expect(draft.quantity).toBe(13)
    expect(draft.artworkId).toBeUndefined()
    expect(draft.title).toContain('2 mẫu tranh')
    expect(draft.description).toContain('1. Đám cưới chuột')
    expect(draft.description).toContain('× 5 bản')
    expect(draft.description).toContain('2. Gà Đại Cát')
    expect(draft.description).toContain('× 8 bản')
  })

  it('giữ artworkId khi chỉ có 1 mẫu tranh hợp lệ và không gắn cứng số bản vào mô tả', () => {
    const draft = buildCombinedRfqDraft([
      { artwork: fakeArtwork(UUID_1, 'Đám cưới chuột'), quantity: 100 },
    ])
    expect(draft.artworkId).toBe(UUID_1)
    expect(draft.quantity).toBe(100)
    expect(draft.description).toContain('1. Đám cưới chuột (Xưởng Nguyễn Đăng) — đơn giá tham khảo')
    expect(draft.description).not.toContain('× 100 bản')
  })

  it('tách mỗi mẫu tranh thành 1 RFQ riêng kèm thông tin giao hàng chung', () => {
    const drafts = buildPerItemRfqDrafts(
      [
        { artwork: fakeArtwork(UUID_1, 'Đám cưới chuột'), quantity: 10 },
        { artwork: fakeArtwork(UUID_2, 'Lý ngư vọng nguyệt'), quantity: 20 },
      ],
      { requiredDate: '2026-12-30', deliveryAddress: 'Hà Nội', notes: 'Đóng ống trúc' },
    )

    expect(drafts).toHaveLength(2)
    expect(drafts[0]).toMatchObject({
      artworkId: UUID_1,
      quantity: 10,
      requiredDate: '2026-12-30',
      deliveryAddress: 'Hà Nội',
    })
    expect(drafts[1]).toMatchObject({
      artworkId: UUID_2,
      quantity: 20,
      requiredDate: '2026-12-30',
      deliveryAddress: 'Hà Nội',
    })
    expect(drafts[0].description).toContain('Đóng ống trúc')
  })
})
