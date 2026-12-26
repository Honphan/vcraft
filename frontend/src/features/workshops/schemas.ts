import { z } from 'zod'
import { optionalPhoneSchema } from '@/lib/phone'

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
  contactPhone: optionalPhoneSchema,
})
export type WorkshopProfileInput = z.infer<typeof workshopProfileSchema>

export const bankAccountSchema = z.object({
  bankBin: z.string().min(1, 'Chọn ngân hàng'),
  accountNumber: z
    .string()
    .trim()
    .regex(/^(?:[\s.-]*[0-9A-Za-z]){6,19}[\s.-]*$/, 'Số tài khoản gồm 6 đến 19 chữ số hoặc chữ cái'),
  accountHolder: z.string().trim().min(2, 'Nhập tên chủ tài khoản').max(100, 'Tối đa 100 ký tự'),
})
export type BankAccountInput = z.infer<typeof bankAccountSchema>
