import type { CartItem } from '@/stores/cart.store'
import type { Artwork } from '@/types/api'
import { canBuyArtwork } from '@/features/artworks/sale-policy'

export const MAX_ITEMS = 20
export const STANDARD_SHIPPING_FEE = 30_000

export function checkoutIssue(items: CartItem[], artworks: Artwork[]) {
  if (!items.length) return 'Giỏ tranh đang trống.'
  if (items.length > MAX_ITEMS) return 'Mỗi đơn tối đa 20 mẫu tranh.'
  const byId = new Map(artworks.map((a) => [a.id, a]))
  if (new Set(items.map((i) => i.artworkId)).size !== items.length) return 'Có mẫu tranh trùng trong giỏ.'
  for (const item of items) {
    const art = byId.get(item.artworkId)
    if (!art || !canBuyArtwork(art)) return 'Có tranh không còn bán trực tiếp. Vui lòng kiểm tra giỏ.'
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 1000 ||
      item.quantity > art.stockQuantity
    )
      return art.title + ' chỉ còn ' + art.stockQuantity + ' bản. Vui lòng kiểm tra số lượng.'
    if (art.workshopId !== byId.get(items[0].artworkId)?.workshopId) return 'Mỗi đơn chỉ gồm tranh của một xưởng.'
  }
  return ''
}
