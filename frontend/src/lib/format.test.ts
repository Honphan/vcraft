import { formatDate, formatVnd, formatVndNumber, imageVariant, normalizeVietnamese } from './format'

describe('format', () => {
  it('định dạng tiền VND', () => {
    expect(formatVnd('150000.00').replace(/\s/g, ' ')).toBe('150.000 ₫')
    expect(formatVnd(null)).toBe('Liên hệ')
    expect(formatVndNumber('420000.00')).toBe('420.000')
    expect(formatVndNumber(null)).toBeNull()
  })

  it('định dạng ngày tiếng Việt', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate('2026-11-18T09:00:00+07:00')).toMatch(/18\/11\/2026/)
  })

  it('chuẩn hóa chuỗi tiếng Việt không phân biệt dấu', () => {
    expect(normalizeVietnamese('Đám cưới chuột')).toBe('dam cuoi chuot')
    expect(normalizeVietnamese('  Lợn Đàn Âm Dương ')).toBe('lon dan am duong')
  })

  it('đổi URL ảnh sang kích thước khác (local & Cloudinary)', () => {
    expect(imageVariant('/uploads/a/b-large.webp', 'thumb')).toBe('/uploads/a/b-thumb.webp')
    expect(
      imageVariant(
        'https://res.cloudinary.com/demo/image/upload/v1/vcraft/artworks/1/img-large.webp',
        'medium',
      ),
    ).toBe('https://res.cloudinary.com/demo/image/upload/v1/vcraft/artworks/1/img-medium.webp')
    expect(
      imageVariant('https://res.cloudinary.com/demo/image/upload/v1/vcraft/art.webp', 'thumb'),
    ).toBe('https://res.cloudinary.com/demo/image/upload/c_limit,w_320,f_auto,q_auto/v1/vcraft/art.webp')
    expect(imageVariant('https://x.test/p.jpg', 'thumb')).toBe('https://x.test/p.jpg')
    expect(imageVariant(null, 'thumb')).toBeUndefined()
  })
})
