import { z } from 'zod'

export const newsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Tiêu đề tối thiểu 5 ký tự')
    .max(240, 'Tiêu đề tối đa 240 ký tự'),
  body: z.string().trim().min(10, 'Nội dung tối thiểu 10 ký tự'),
  isPublished: z.boolean().optional(),
})

export type NewsFormValues = z.input<typeof newsSchema>
export type NewsFormOutput = z.output<typeof newsSchema>
