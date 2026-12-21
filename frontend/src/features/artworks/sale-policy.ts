import type { Artwork } from '@/types/api'

/** Chỉ phục vụ UX; checkout vẫn phải kiểm tra lại dưới transaction ở backend. */
export function canBuyArtwork(artwork: Artwork): boolean {
  const price = Number(artwork.displayPrice)
  return (
    artwork.status === 'PUBLISHED' &&
    artwork.saleEnabled === true &&
    artwork.stockQuantity > 0 &&
    artwork.displayPrice !== null &&
    Number.isFinite(price) &&
    price > 0 &&
    artwork.workshop?.approvalStatus === 'APPROVED'
  )
}
