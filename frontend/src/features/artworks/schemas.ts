import { z } from 'zod'

/** Ô để trống gửi null để xoá giá trị cũ khi sửa. */
const optionalText = (max?: number) =>
  z
    .string()
    .trim()
    .max(max ?? 20_000, `Tối đa ${max ?? 20_000} ký tự`)
    .transform((v) => v || null)

export const artworkSchema = z
  .object({
    title: z.string().trim().min(2, 'Tên tranh tối thiểu 2 ký tự').max(240, 'Tối đa 240 ký tự'),
    theme: optionalText(120),
    story: optionalText(),
    paperType: optionalText(120),
    technique: optionalText(160),
    displayPrice: z.preprocess(
      (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
      z.number({ message: 'Giá phải là số' }).min(0, 'Giá không được âm').max(999_999_999_999, 'Giá quá lớn').nullable(),
    ),
    saleEnabled: z.boolean(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
  })
  .refine((v) => !v.saleEnabled || (v.displayPrice ?? 0) > 0, {
    path: ['displayPrice'],
    message: 'Cần nhập giá lớn hơn 0 để bán lẻ',
  })
export type ArtworkInput = z.output<typeof artworkSchema>
export type ArtworkFormValues = z.input<typeof artworkSchema>
