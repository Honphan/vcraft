const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const dateFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** "150000.00" → "150.000 ₫" */
export function formatVnd(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Liên hệ'
  return vnd.format(Number(value))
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
