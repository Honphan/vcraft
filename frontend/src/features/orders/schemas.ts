import { z } from 'zod'

/** Số Việt Nam: 0912 345 678, 024.3825.1234, +84912345678 */
const PHONE_RE = /^(?:0|\+84)[1-9]\d{8,9}$/

export const checkoutSchema = z.object({
  receiverName: z.string().trim().min(2, 'Nhập họ tên người nhận').max(160, 'Tối đa 160 ký tự'),
  receiverPhone: z
    .string()
    .transform((value) => value.replace(/[\s.()-]/g, ''))
    .pipe(z.string().regex(PHONE_RE, 'Số điện thoại không hợp lệ, ví dụ 0912 345 678')),
  deliveryAddress: z.string().trim().min(5, 'Nhập địa chỉ giao tranh').max(400, 'Tối đa 400 ký tự'),
  note: z.string().trim().max(1000, 'Tối đa 1000 ký tự').optional(),
  paymentMethod: z.enum(['COD', 'BANK_TRANSFER']),
})
export type CheckoutFormValues = z.input<typeof checkoutSchema>
export type CheckoutInput = z.output<typeof checkoutSchema>
