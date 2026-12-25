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

const dateTimeFmt = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return dateTimeFmt.format(new Date(value))
}

export type ImageVariant = 'thumb' | 'medium' | 'large'

const VARIANT_WIDTH: Record<ImageVariant, number> = {
  thumb: 320,
  medium: 800,
  large: 1600,
}

/**
 * Đổi kích thước ảnh theo 2 nguồn:
 * 1. Local storage (`...-thumb.webp` / `-medium.webp` / `-large.webp`)
 * 2. Cloudinary delivery URL (`https://res.cloudinary.com/.../image/upload/...`):
 *    nếu có hậu tố `-thumb/-medium/-large.webp` thì đổi hậu tố; nếu không có thì
 *    chèn transform `c_limit,w_<px>,f_auto,q_auto` sau `/image/upload/`.
 */
export function imageVariant(url: string | null | undefined, variant: ImageVariant): string | undefined {
  if (!url) return undefined
  if (/-(thumb|medium|large)\.webp($|\?)/.test(url)) {
    return url.replace(/-(thumb|medium|large)\.webp($|\?)/, `-${variant}.webp$2`)
  }
  const cloudinaryUploadMarker = '/image/upload/'
  if (url.includes('res.cloudinary.com') && url.includes(cloudinaryUploadMarker)) {
    const idx = url.indexOf(cloudinaryUploadMarker) + cloudinaryUploadMarker.length
    const prefix = url.slice(0, idx)
    const rest = url.slice(idx)
    const firstSegment = rest.split('/')[0] ?? ''
    const hasTransform = /^(c_|w_|h_|q_|f_)/.test(firstSegment)
    if (!hasTransform) {
      return `${prefix}c_limit,w_${VARIANT_WIDTH[variant]},f_auto,q_auto/${rest}`
    }
  }
  return url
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
