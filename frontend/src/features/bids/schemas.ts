import { z } from 'zod'

export const bidSchema = z.object({
  unitPrice: z.coerce.number<string | number>({ message: 'Đơn giá phải là số' }).min(0),
  offeredQuantity: z.coerce.number<string | number>().int().min(1, 'Tối thiểu 1'),
  leadDays: z.coerce.number<string | number>().int().min(1, 'Tối thiểu 1 ngày'),
  message: z.string().optional(),
})
export type BidFormValues = z.input<typeof bidSchema>
export type BidInput = z.output<typeof bidSchema>
