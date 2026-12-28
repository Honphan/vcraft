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

export const refundRequestSchema = z.object({
  reason: z.string().trim().min(1, 'Vui lòng nhập lý do hoàn tiền').max(500, 'Tối đa 500 ký tự'),
  bankBin: z.string().min(1, 'Chọn ngân hàng nhận tiền'),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^(?:[\s.-]*[0-9A-Za-z]){6,19}[\s.-]*$/, 'Số tài khoản gồm 6 đến 19 chữ số hoặc chữ cái'),
  bankAccountHolder: z
    .string()
    .trim()
    .min(2, 'Nhập tên chủ tài khoản')
    .max(100, 'Tối đa 100 ký tự'),
})
export type RefundRequestInput = z.infer<typeof refundRequestSchema>

export const workshopRefundSubmitSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(1, 'Nhập mã giao dịch hoàn tiền')
    .max(160, 'Tối đa 160 ký tự'),
  note: z.string().trim().max(500, 'Tối đa 500 ký tự').optional(),
})
export type WorkshopRefundSubmitInput = z.infer<typeof workshopRefundSubmitSchema>
