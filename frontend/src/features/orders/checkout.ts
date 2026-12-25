import axios from 'axios'
import { getErrorMessage } from '@/lib/api-client'
import type { Order } from '@/types/api'
import { OrderStatus } from '@/types/enums'
import { ordersApi, type CheckoutGroup } from './api'
import type { CheckoutInput } from './schemas'

const STORAGE_KEY = 'vcraft-checkout-keys'

function readKeys(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function writeKey(signature: string, key: string | undefined) {
  const { [signature]: _old, ...rest } = readKeys()
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(key ? { ...rest, [signature]: key } : rest))
  } catch {
    // Trình duyệt chặn bộ nhớ: vẫn đặt được, chỉ mất khả năng nhận lại đơn sau khi tải lại trang
  }
}

// Không dùng crypto.randomUUID: hàm này không có khi mở web qua http ngoài localhost
const randomKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

/**
 * Gửi một đơn. Khoá chống trùng gắn với nội dung giỏ và chỉ bỏ khi đã biết kết quả,
 * nên mất mạng rồi bấm lại (kể cả sau khi tải lại trang) sẽ nhận về đúng đơn cũ.
 */
export async function placeOrder(
  userId: string,
  group: CheckoutGroup,
  receiver: CheckoutInput,
): Promise<Order> {
  const lines = group.items.map((i) => `${i.artworkId}:${i.quantity}`).sort()
  const signature = [userId, group.workshopId, ...lines].join('|')

  const send = async () => {
    const key = readKeys()[signature] ?? randomKey()
    writeKey(signature, key)
    const order = await ordersApi.create({ ...receiver, items: group.items }, key)
    writeKey(signature, undefined)
    return order
  }

  try {
    const order = await send()
    // Khoá cũ trỏ tới đơn đã huỷ: khách đang muốn đặt lại, tạo đơn mới
    return order.status === OrderStatus.CANCELLED ? await send() : order
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data?.code === 'IDEMPOTENCY_CONFLICT') {
      writeKey(signature, undefined)
      throw new Error(
        'Lần đặt trước với các tranh này đã được ghi nhận. Hãy xem Đơn hàng của tôi, bấm đặt lại nếu bạn muốn mua thêm.',
        { cause: error },
      )
    }
    throw new Error(getErrorMessage(error), { cause: error })
  }
}
