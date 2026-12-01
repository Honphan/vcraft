import { z } from 'zod'

export const rfqSchema = z.object({
  title: z.string().trim().min(5, 'Tiêu đề tối thiểu 5 ký tự').max(240),
  description: z.string().optional(),
  quantity: z.coerce.number<string | number>({ message: 'Số lượng phải là số' }).int().min(1, 'Tối thiểu 1'),
  requiredDate: z
    .string()
    .optional()
    .refine((v) => !v || new Date(v) > new Date(), 'Ngày cần hàng phải ở tương lai'),
  deliveryAddress: z.string().max(400).optional(),
  artworkId: z.uuid().optional(),
})
export type RfqFormValues = z.input<typeof rfqSchema>
export type RfqInput = z.output<typeof rfqSchema>
