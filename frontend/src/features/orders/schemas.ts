import { z } from 'zod'
import { phoneSchema } from '@/lib/phone'

export const checkoutSchema = z.object({
  receiverName: z.string().trim().min(2, 'Nhập họ tên người nhận').max(160, 'Tối đa 160 ký tự'),
  receiverPhone: phoneSchema,
  deliveryAddress: z.string().trim().min(5, 'Nhập địa chỉ giao tranh').max(400, 'Tối đa 400 ký tự'),
  note: z.string().trim().max(1000, 'Tối đa 1000 ký tự').optional(),
  paymentMethod: z.enum(['COD', 'BANK_TRANSFER']),
})
export type CheckoutFormValues = z.input<typeof checkoutSchema>
export type CheckoutInput = z.output<typeof checkoutSchema>
