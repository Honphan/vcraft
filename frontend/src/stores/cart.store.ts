import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Artwork } from '@/types/api'

export interface CartItem {
  artwork: Artwork
  quantity: number
}

interface CartState {
  items: CartItem[]
  isOpen: boolean
  openCart: () => void
  closeCart: () => void
  addItem: (artwork: Artwork, quantity?: number) => void
  updateQuantity: (artworkId: string, quantity: number) => void
  removeItem: (artworkId: string) => void
  clear: () => void
}

/**
 * Giỏ tranh chọn mua / gom mẫu trước khi đặt hoặc tạo RFQ.
 * Lưu vào localStorage ("vcraft-cart") bằng Zustand persist.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      addItem: (artwork, quantity = 1) =>
        set((state) => {
          const safeQty = Math.max(1, Math.min(99, Math.floor(quantity)))
          const idx = state.items.findIndex((entry) => entry.artwork.id === artwork.id)
          if (idx === -1) {
            return { items: [...state.items, { artwork, quantity: safeQty }] }
          }
          return {
            items: state.items.map((entry, i) =>
              i === idx ? { ...entry, quantity: Math.min(99, entry.quantity + safeQty) } : entry,
            ),
          }
        }),
      updateQuantity: (artworkId, quantity) =>
        set((state) => {
          const rounded = Math.floor(quantity)
          if (rounded <= 0) {
            return { items: state.items.filter((entry) => entry.artwork.id !== artworkId) }
          }
          const clamped = Math.min(99, rounded)
          return {
            items: state.items.map((entry) =>
              entry.artwork.id === artworkId ? { ...entry, quantity: clamped } : entry,
            ),
          }
        }),
      removeItem: (artworkId) =>
        set((state) => ({
          items: state.items.filter((entry) => entry.artwork.id !== artworkId),
        })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'vcraft-cart',
      partialize: (state) => ({ items: state.items }),
    },
  ),
)
