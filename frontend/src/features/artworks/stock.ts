import type { Artwork } from '@/types/api'

/** Tình trạng bán lẻ của tranh, dùng chung cho thẻ tranh, trang chi tiết và giỏ hàng. */
export function getStock(artwork: Pick<Artwork, 'saleEnabled' | 'stockQuantity'>) {
  if (!artwork.saleEnabled) return { canBuy: false, label: 'Chỉ đặt sỉ' }
  if (artwork.stockQuantity <= 0) return { canBuy: false, label: 'Hết hàng' }
  return { canBuy: true, label: `Còn ${artwork.stockQuantity.toLocaleString('vi-VN')} bản` }
}
