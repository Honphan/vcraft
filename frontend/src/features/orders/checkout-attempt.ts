import axios from 'axios'
import { useCartStore } from '@/stores/cart.store'
import { useAuthStore } from '@/stores/auth.store'
import { ordersApi, type CheckoutInput } from './api'

export type Attempt = { key: string; body: CheckoutInput }
const slot = (buyer: string) => 'vcraft-checkout:' + buyer

// Chỉ chia sẻ khóa giữa các tab. Địa chỉ và điện thoại chỉ nằm trong phiên của tab đang đặt.
export function pendingKey(buyer: string) {
  return localStorage.getItem(slot(buyer))
}

export function resumeCheckout(buyer: string): Attempt | null {
  const saved = sessionStorage.getItem(slot(buyer))
  if (!saved) return null
  try {
    const attempt: Attempt = JSON.parse(saved)
    if (attempt.key === pendingKey(buyer) && Array.isArray(attempt.body?.items)) return attempt
  } catch {
    // Giữ khóa chung nếu bản nháp bị hỏng để yêu cầu kiểm tra lịch sử trước khi đặt lại.
  }
  sessionStorage.removeItem(slot(buyer))
  return null
}

function forget(buyer: string, key: string) {
  if (pendingKey(buyer) === key) localStorage.removeItem(slot(buyer))
  sessionStorage.removeItem(slot(buyer))
}

async function exclusive<T>(buyer: string, work: () => Promise<T>) {
  if (!navigator.locks) return work()
  return navigator.locks.request(slot(buyer), { ifAvailable: true }, (lock) => {
    if (!lock) throw new Error('Một tab khác đang đặt hàng. Vui lòng chờ và kiểm tra đơn mua.')
    return work()
  })
}

export function discardAttempt(buyer: string, key: string) {
  return exclusive(buyer, async () => forget(buyer, key))
}

export function placeOrder(buyer: string, body: CheckoutInput, previous: string | null) {
  return exclusive(buyer, async () => {
    const cart = useCartStore
    await cart.persist.rehydrate()
    if (useAuthStore.getState().user?.id !== buyer || pendingKey(buyer) !== previous)
      throw new Error('Phiên đặt hàng đã thay đổi. Hãy kiểm tra đơn mua trước khi tiếp tục.')
    const currentItems = cart.getState().items
    if (
      !previous &&
      (currentItems.length !== body.items.length ||
        currentItems.some(
          (item, i) => item.artworkId !== body.items[i].artworkId || item.quantity !== body.items[i].quantity,
        ))
    )
      throw new Error('Giỏ hàng đã thay đổi. Vui lòng kiểm tra lại.')
    const key = previous ?? crypto.randomUUID()
    sessionStorage.setItem(slot(buyer), JSON.stringify({ key, body }))
    localStorage.setItem(slot(buyer), key)
    let order
    try {
      order = await ordersApi.create(body, key)
      if (!order?.id) throw new Error('Chưa nhận được mã đơn hàng.')
    } catch (error) {
      // Chỉ bỏ khóa khi máy chủ từ chối dứt khoát. Timeout và lỗi 5xx có thể xảy ra sau commit.
      if (
        axios.isAxiosError(error) &&
        [400, 404, 409, 422].includes(error.response?.status ?? 0) &&
        error.response?.data?.code !== 'IDEMPOTENCY_CONFLICT'
      )
        forget(buyer, key)
      throw error
    }
    await cart.persist.rehydrate()
    if (pendingKey(buyer) === key) {
      const current = cart.getState().items
      const unchanged = body.items.filter((i) =>
        current.some((c) => c.artworkId === i.artworkId && c.quantity === i.quantity),
      )
      cart.getState().removeItems(unchanged.map((i) => i.artworkId))
      forget(buyer, key)
    }
    return order
  })
}
