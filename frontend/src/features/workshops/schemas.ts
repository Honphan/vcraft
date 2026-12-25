import { z } from 'zod'

export const certificateSchema = z.object({
  name: z.string().trim().min(2, 'Tên chứng nhận tối thiểu 2 ký tự').max(200, 'Tối đa 200 ký tự'),
  issuer: z.string().trim().min(2, 'Nơi cấp tối thiểu 2 ký tự').max(200, 'Tối đa 200 ký tự'),
  issuedOn: z
    .string()
    .refine((v) => !v || new Date(v) <= new Date(), 'Ngày cấp không được ở tương lai')
    .transform((v) => v || undefined),
})
export type CertificateFormValues = z.input<typeof certificateSchema>
export type CertificateInput = z.output<typeof certificateSchema>

const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
    z.number().min(min).max(max).optional(),
  )

export const workshopProfileSchema = z.object({
  name: z.string().trim().min(2, 'Tên xưởng tối thiểu 2 ký tự').max(200),
  story: z.string().optional(),
  address: z.string().max(400).optional(),
  latitude: optionalNumber(-90, 90),
  longitude: optionalNumber(-180, 180),
  visitingEnabled: z.boolean().optional(),
  visitingHours: z.string().max(200).optional(),
})
export type WorkshopProfileInput = z.infer<typeof workshopProfileSchema>
