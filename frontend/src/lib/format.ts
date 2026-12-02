const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const vndNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** "150000.00" → "150.000 ₫" */
export function formatVnd(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Liên hệ'
  return vnd.format(Number(value))
}

/** "420000.00" → "420.000" (dùng ghép với ký hiệu đ gạch chân trên thẻ tranh) */
export function formatVndNumber(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  return vndNumber.format(num)
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return dateFmt.format(new Date(value))
}

export type ImageVariant = 'thumb' | 'medium' | 'large'

/**
 * Backend lưu mỗi ảnh 3 kích thước: ...-thumb.webp / -medium.webp / -large.webp
 * (xem backend/src/storage/image-processing.service.ts). Trang danh sách dùng thumb/medium.
 */
export function imageVariant(url: string | null | undefined, variant: ImageVariant): string | undefined {
  if (!url) return undefined
  return url.replace(/-(thumb|medium|large)\.webp$/, `-${variant}.webp`)
}

/**
 * Chuẩn hóa chuỗi tiếng Việt (hạ chữ thường, đổi đ -> d, bỏ dấu thanh)
 * để tìm kiếm không phân biệt có dấu / không dấu.
 */
export function normalizeVietnamese(value: string): string {
  return value
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}
