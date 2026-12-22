import { z } from 'zod'
import { StepKind } from '@/types/enums'

export const STEP_KINDS = [
  StepKind.WOODBLOCK_CARVING,
  StepKind.PAPER_COATING,
  StepKind.COLOR_PREPARATION,
  StepKind.PRINTING,
  StepKind.DRYING,
  StepKind.FINISHING,
  StepKind.OTHER,
] as const

export const createBatchSchema = z.object({
  artworkId: z.uuid('Vui lòng chọn tác phẩm'),
  quantity: z.coerce
    .number<string | number>({ message: 'Số lượng phải là số' })
    .int('Số lượng phải là số nguyên')
    .min(1, 'Tối thiểu 1 bản'),
  batchCode: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim().toUpperCase() ?? ''
      return trimmed === '' ? undefined : trimmed
    })
    .refine((v) => v === undefined || v.length <= 50, 'Mã lô tối đa 50 ký tự')
    .refine(
      (v) => v === undefined || /^[A-Z0-9-]+$/.test(v),
      'Mã lô chỉ gồm chữ in hoa A-Z, số 0-9 và dấu -',
    ),
  publicVisible: z.boolean().optional(),
})
export type CreateBatchFormValues = z.input<typeof createBatchSchema>
export type CreateBatchFormOutput = z.output<typeof createBatchSchema>

export const createStepSchema = z.object({
  kind: z.enum(STEP_KINDS, { message: 'Vui lòng chọn loại công đoạn' }),
  title: z.string().trim().min(2, 'Tiêu đề tối thiểu 2 ký tự').max(200, 'Tiêu đề tối đa 200 ký tự'),
  description: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim() ?? ''
      return trimmed === '' ? undefined : trimmed
    })
    .refine((v) => v === undefined || v.length <= 2000, 'Mô tả tối đa 2000 ký tự'),
  occurredAt: z
    .string()
    .min(1, 'Vui lòng chọn ngày thực hiện')
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Ngày thực hiện không hợp lệ'),
})
export type CreateStepFormValues = z.input<typeof createStepSchema>
export type CreateStepFormOutput = z.output<typeof createStepSchema>
