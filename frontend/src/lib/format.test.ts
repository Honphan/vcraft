import { formatVnd, imageVariant } from './format'

describe('format', () => {
  it('định dạng tiền VND', () => {
    expect(formatVnd('150000.00').replace(/\s/g, ' ')).toBe('150.000 ₫')
    expect(formatVnd(null)).toBe('Liên hệ')
  })

  it('đổi URL ảnh sang kích thước khác', () => {
    expect(imageVariant('/uploads/a/b-large.webp', 'thumb')).toBe('/uploads/a/b-thumb.webp')
    expect(imageVariant('https://x.test/p.jpg', 'thumb')).toBe('https://x.test/p.jpg')
    expect(imageVariant(null, 'thumb')).toBeUndefined()
  })
})
