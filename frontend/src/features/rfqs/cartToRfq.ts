import { formatVnd } from '@/lib/format'
import type { RfqInput } from '@/features/rfqs/schemas'
import type { CartItem } from '@/stores/cart.store'
import type { Artwork } from '@/types/api'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ResolvedCartItem {
  artwork: Artwork
  quantity: number
}

export function isUuid(value: string | undefined | null): value is string {
  return Boolean(value && UUID_RE.test(value.trim()))
}

export function serializeCartRfqItems(items: CartItem[]): string {
  return items
    .filter((entry) => entry.artworkId.trim().length > 0 && entry.quantity > 0)
    .map((entry) => `${entry.artworkId}:${Math.max(1, Math.min(999999, Math.floor(entry.quantity)))}`)
    .join(',')
}

export function parseCartRfqItems(params: URLSearchParams): CartItem[] {
  const rawList = params.get('items')
  if (rawList) {
    const merged = new Map<string, number>()
    for (const token of rawList.split(',')) {
      const cleaned = token.trim()
      if (!cleaned) continue
      const sep = cleaned.lastIndexOf(':')
      const rawId = (sep > 0 ? cleaned.slice(0, sep) : cleaned).trim()
      const rawQty = sep > 0 ? Number(cleaned.slice(sep + 1)) : 1
      if (!rawId) continue
      const safeQty = Number.isFinite(rawQty) && rawQty > 0 ? Math.floor(rawQty) : 1
      merged.set(rawId, (merged.get(rawId) ?? 0) + safeQty)
    }
    if (merged.size > 0) {
      return Array.from(merged, ([artworkId, quantity]) => ({ artworkId, quantity }))
    }
  }

  const legacyArtworkId = params.get('artworkId')?.trim()
  if (legacyArtworkId) {
    return [{ artworkId: legacyArtworkId, quantity: 100 }]
  }
  return []
}

function formatCartLine(
  entry: ResolvedCartItem,
  index: number,
  includeQuantity = true,
): string {
  const workshopPart = entry.artwork.workshop?.name ? ` (${entry.artwork.workshop.name})` : ''
  const quantityPart = includeQuantity ? ` × ${entry.quantity} bản` : ''
  const pricePart = entry.artwork.displayPrice
    ? ` — đơn giá tham khảo ${formatVnd(entry.artwork.displayPrice)}/bản`
    : ''
  return `${index + 1}. ${entry.artwork.title}${workshopPart}${quantityPart}${pricePart}`
}

export function buildCombinedRfqDraft(resolved: ResolvedCartItem[]): {
  title: string
  description: string
  quantity: number
  artworkId?: string
} {
  if (resolved.length === 0) {
    return { title: '', description: '', quantity: 100 }
  }

  const totalQuantity = resolved.reduce((sum, entry) => sum + Math.max(1, entry.quantity), 0)
  if (resolved.length === 1) {
    const only = resolved[0]
    return {
      title: `Yêu cầu báo giá in sỉ: ${only.artwork.title}`,
      description: `Mẫu tranh từ giỏ chọn: ${formatCartLine(only, 0, false)}`,
      quantity: Math.max(1, only.quantity),
      artworkId: isUuid(only.artwork.id) ? only.artwork.id : undefined,
    }
  }

  const firstTitle = resolved[0].artwork.title
  return {
    title: `Yêu cầu báo giá ${resolved.length} mẫu tranh (${firstTitle}…)`,
    description: [
      `Danh sách ${resolved.length} mẫu tranh Đông Hồ từ giỏ hàng:`,
      ...resolved.map((entry, idx) => formatCartLine(entry, idx)),
    ].join('\n'),
    quantity: totalQuantity,
  }
}

export function buildPerItemRfqDrafts(
  resolved: ResolvedCartItem[],
  shared: {
    requiredDate?: string
    deliveryAddress?: string
    notes?: string
  },
): RfqInput[] {
  const noteSuffix = shared.notes?.trim() ? `\n\nGhi chú chung:\n${shared.notes.trim()}` : ''
  return resolved.map((entry, idx) => ({
    title: `Yêu cầu báo giá in sỉ: ${entry.artwork.title}`,
    description: `Tách từ giỏ hàng (${idx + 1}/${resolved.length}): ${formatCartLine(entry, 0)}${noteSuffix}`,
    quantity: Math.max(1, entry.quantity),
    artworkId: isUuid(entry.artwork.id) ? entry.artwork.id : undefined,
    requiredDate: shared.requiredDate || undefined,
    deliveryAddress: shared.deliveryAddress?.trim() || undefined,
  }))
}
