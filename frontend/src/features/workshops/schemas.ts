import { z } from 'zod'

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
