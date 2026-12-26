import { z } from 'zod'

export const quantitySchema = z.coerce
  .number<string | number>({ message: 'Số lượng phải là số' })
  .int('Số lượng phải là số nguyên')
  .min(1, 'Tối thiểu 1')
  .max(1_000_000, 'Tối đa 1.000.000 bản')

export const rfqSchema = z.object({
  title: z.string().trim().min(5, 'Tiêu đề tối thiểu 5 ký tự').max(240),
  description: z.string().optional(),
  quantity: quantitySchema,
  requiredDate: z
    .string()
    .optional()
    .refine((v) => !v || new Date(v) > new Date(), 'Ngày cần hàng phải ở tương lai'),
  deliveryAddress: z.string().max(400).optional(),
  artworkId: z.uuid().optional(),
})
export type RfqFormValues = z.input<typeof rfqSchema>
export type RfqInput = z.output<typeof rfqSchema>
/** Khi sửa nháp, null để xoá giá trị cũ */
export type RfqUpdateInput = {
  [K in keyof RfqInput]?: RfqInput[K] | (K extends 'title' | 'quantity' ? never : null)
}
