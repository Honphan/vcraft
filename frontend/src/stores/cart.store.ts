import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartItem {
  artworkId: string
  quantity: number
}

interface CartState {
  items: CartItem[]
  isOpen: boolean
  openCart: () => void
  closeCart: () => void
  addItem: (artworkId: string, quantity?: number) => void
  updateQuantity: (artworkId: string, quantity: number) => void
  /** Đổi mã tranh, gộp số lượng nếu mã mới đã có trong giỏ */
  replaceItem: (artworkId: string, nextId: string) => void
  removeItem: (artworkId: string) => void
  removeItems: (artworkIds: string[]) => void
  clear: () => void
}

function clampQty(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1
  return Math.max(1, Math.min(99, Math.floor(quantity)))
}

/** Chuyển dữ liệu giỏ cũ (`{ artwork: { id }, quantity }`) sang `{ artworkId, quantity }`. */
export function migratePersistedCart(persisted: unknown): { items: CartItem[] } {
  if (!persisted || typeof persisted !== 'object') {
    return { items: [] }
  }
  const rawItems = (persisted as { items?: unknown }).items
  if (!Array.isArray(rawItems)) {
    return { items: [] }
  }

  const merged = new Map<string, number>()
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as {
      artworkId?: unknown
      artwork?: { id?: unknown } | null
      quantity?: unknown
    }
    const id =
      typeof record.artworkId === 'string' && record.artworkId.trim()
        ? record.artworkId.trim()
        : typeof record.artwork?.id === 'string' && record.artwork.id.trim()
          ? record.artwork.id.trim()
          : null
    if (!id) continue
    const qty = clampQty(Number(record.quantity ?? 1))
    merged.set(id, Math.min(99, (merged.get(id) ?? 0) + qty))
  }

  return {
    items: Array.from(merged, ([artworkId, quantity]) => ({ artworkId, quantity })),
  }
}

/**
 * Giỏ tranh chọn mua / gom mẫu trước khi đặt hoặc tạo RFQ.
 * Chỉ lưu `artworkId` và `quantity` trong localStorage ("vcraft-cart");
 * thông tin mới nhất của tranh được tải lại từ API qua `useArtworksByIds`.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      addItem: (artworkId, quantity = 1) =>
        set((state) => {
          const safeQty = clampQty(quantity)
          const idx = state.items.findIndex((entry) => entry.artworkId === artworkId)
          if (idx === -1) {
            return { items: [...state.items, { artworkId, quantity: safeQty }] }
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
            return { items: state.items.filter((entry) => entry.artworkId !== artworkId) }
          }
          const clamped = clampQty(rounded)
          return {
            items: state.items.map((entry) =>
              entry.artworkId === artworkId ? { ...entry, quantity: clamped } : entry,
            ),
          }
        }),
      replaceItem: (artworkId, nextId) =>
        set((state) => {
          if (!state.items.some((entry) => entry.artworkId === artworkId)) return state
          return migratePersistedCart({
            items: state.items.map((entry) =>
              entry.artworkId === artworkId ? { ...entry, artworkId: nextId } : entry,
            ),
          })
        }),
      removeItem: (artworkId) =>
        set((state) => ({
          items: state.items.filter((entry) => entry.artworkId !== artworkId),
        })),
      removeItems: (artworkIds) =>
        set((state) => {
          const toDelete = new Set(artworkIds)
          return {
            items: state.items.filter((entry) => !toDelete.has(entry.artworkId)),
          }
        }),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'vcraft-cart',
      version: 2,
      partialize: (state) => ({ items: state.items }),
      migrate: (persisted) => migratePersistedCart(persisted),
    },
  ),
)
