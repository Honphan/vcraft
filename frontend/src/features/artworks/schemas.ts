import { z } from 'zod'

export const artworkSchema = z.object({
  title: z.string().trim().min(2, 'Tên tranh tối thiểu 2 ký tự').max(240),
  theme: z.string().max(120).optional(),
  story: z.string().optional(),
  paperType: z.string().max(120).optional(),
  technique: z.string().max(160).optional(),
  displayPrice: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : Number(v)),
    z.number({ message: 'Giá phải là số' }).min(0).optional(),
  ),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
})
export type ArtworkInput = z.output<typeof artworkSchema>
export type ArtworkFormValues = z.input<typeof artworkSchema>
