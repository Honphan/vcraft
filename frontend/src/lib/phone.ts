import { z } from 'zod'

/** Số Việt Nam: 0912 345 678, 024.3825.1234, +84912345678 */
const PHONE_RE = /^(?:0|\+84)[1-9]\d{8,9}$/

const normalize = (value: string) => value.replace(/[\s.()-]/g, '')
const message = 'Số điện thoại không hợp lệ, ví dụ 0912 345 678'

export const phoneSchema = z.string().transform(normalize).pipe(z.string().regex(PHONE_RE, message))

/** Ô để trống thành null, nhờ vậy xoá được số đã lưu. */
export const optionalPhoneSchema = z
  .string()
  .optional()
  .transform((value) => normalize(value ?? '') || null)
  .refine((value) => value === null || PHONE_RE.test(value), message)
