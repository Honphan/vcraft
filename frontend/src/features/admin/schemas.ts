import { z } from 'zod'
import { UserRole } from '@/types/enums'

export const USER_ROLES = [UserRole.ARTISAN, UserRole.BUYER, UserRole.ADMIN] as const

export const createUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Họ tên tối thiểu 2 ký tự')
    .max(160, 'Họ tên tối đa 160 ký tự'),
  email: z
    .string()
    .trim()
    .email('Email không hợp lệ')
    .max(255, 'Email tối đa 255 ký tự'),
  role: z.enum(USER_ROLES, { message: 'Vui lòng chọn vai trò' }),
  temporaryPassword: z
    .string()
    .min(8, 'Mật khẩu tạm tối thiểu 8 ký tự')
    .max(72, 'Mật khẩu tạm tối đa 72 ký tự'),
})

export type CreateUserFormValues = z.input<typeof createUserSchema>
export type CreateUserFormOutput = z.output<typeof createUserSchema>
