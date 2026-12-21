import { z } from 'zod'

const priceSchema = z
  .number({ message: 'Giá phải là số' })
  .min(0, 'Giá không được âm')
  .max(999_999_999_999.99, 'Giá vượt giới hạn cho phép')
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(String(value)), 'Giá có tối đa 2 chữ số thập phân')

export const artworkSchema = z
  .object({
    title: z.string().trim().min(2, 'Tên tranh tối thiểu 2 ký tự').max(240),
    theme: z.string().max(120).optional(),
    story: z.string().optional(),
    paperType: z.string().max(120).optional(),
    technique: z.string().max(160).optional(),
    displayPrice: z.preprocess(
      (v) => (v === '' || v === undefined ? undefined : Number(v)),
      priceSchema.optional(),
    ),
    saleEnabled: z.boolean().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.saleEnabled && !(value.displayPrice !== undefined && value.displayPrice > 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['displayPrice'],
        message: 'Sản phẩm bán trực tiếp phải có giá lớn hơn 0',
      })
    }
  })
export type ArtworkInput = z.output<typeof artworkSchema>
export type ArtworkFormValues = z.input<typeof artworkSchema>

export const artworkSalesSchema = z
  .object({
    displayPrice: z.preprocess(
      (value) => (value === '' || value === null || value === undefined ? null : Number(value)),
      priceSchema.nullable(),
    ),
    saleEnabled: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.saleEnabled && !(value.displayPrice !== null && value.displayPrice > 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['displayPrice'],
        message: 'Sản phẩm bán trực tiếp phải có giá lớn hơn 0',
      })
    }
  })
export type ArtworkSalesInput = z.output<typeof artworkSalesSchema>
export type ArtworkSalesFormValues = z.input<typeof artworkSalesSchema>

export const inventorySchema = z.object({
  delta: z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : Number(value)),
    z
      .number({ message: 'Nhập số lượng cần tăng hoặc giảm' })
      .int('Số lượng phải là số nguyên')
      .min(-2_147_483_647)
      .max(2_147_483_647)
      .refine((value) => value !== 0, 'Số lượng điều chỉnh phải khác 0'),
  ),
})
export type InventoryInput = z.output<typeof inventorySchema>
export type InventoryFormValues = z.input<typeof inventorySchema>
