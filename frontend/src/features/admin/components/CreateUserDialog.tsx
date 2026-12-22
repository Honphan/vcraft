import { zodResolver } from '@hookform/resolvers/zod'
import { RefreshCw, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { LABELS, UserRole } from '@/types/enums'
import { useCreateAdminUser } from '../hooks'
import {
  createUserSchema,
  USER_ROLES,
  type CreateUserFormOutput,
  type CreateUserFormValues,
} from '../schemas'

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = new Uint8Array(10)
  crypto.getRandomValues(bytes)
  const suffix = Array.from(bytes, (b) => chars[b % chars.length]).join('')
  return `Vc@${suffix}`
}

/** Dialog cấp tài khoản cho hộ nghệ nhân / người dùng mới (Ban quản lý). */
export function CreateUserDialog() {
  const [open, setOpen] = useState(false)
  const createUser = useCreateAdminUser()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateUserFormValues, unknown, CreateUserFormOutput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      role: UserRole.ARTISAN,
      temporaryPassword: '',
    },
  })

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      reset({
        fullName: '',
        email: '',
        role: UserRole.ARTISAN,
        temporaryPassword: '',
      })
    }
    setOpen(nextOpen)
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      const created = await createUser.mutateAsync(values)
      toast.success(`Đã cấp tài khoản cho ${created.fullName} (${created.email})`)
      setOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="size-4" aria-hidden="true" />
          Cấp tài khoản
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cấp tài khoản mới</DialogTitle>
          <DialogDescription>
            Tài khoản do Ban quản lý cấp sẽ được kích hoạt ngay và yêu cầu đổi mật khẩu khi đăng nhập lần đầu.
          </DialogDescription>
        </DialogHeader>

        <form id="create-user-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="user-fullname" label="Họ và tên" error={errors.fullName?.message}>
            <Input
              id="user-fullname"
              placeholder="VD: Nghệ nhân Nguyễn Hữu Quả"
              {...register('fullName')}
            />
          </FormField>

          <FormField id="user-email" label="Email đăng nhập" error={errors.email?.message}>
            <Input
              id="user-email"
              type="email"
              placeholder="VD: nghenhan3@vcraft.vn"
              {...register('email')}
            />
          </FormField>

          <FormField id="user-role" label="Vai trò" error={errors.role?.message}>
            <select
              id="user-role"
              {...register('role')}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
            >
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {LABELS[r]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id="user-temp-password"
            label="Mật khẩu tạm thời"
            hint="Tối thiểu 8 ký tự — gửi trực tiếp cho chủ tài khoản"
            error={errors.temporaryPassword?.message}
          >
            <div className="flex gap-2">
              <Input
                id="user-temp-password"
                type="text"
                autoComplete="off"
                placeholder="Tối thiểu 8 ký tự"
                {...register('temporaryPassword')}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setValue('temporaryPassword', generateTempPassword(), { shouldValidate: true })
                }
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Tạo mã
              </Button>
            </div>
          </FormField>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={createUser.isPending}
          >
            Huỷ
          </Button>
          <Button type="submit" form="create-user-form" disabled={createUser.isPending}>
            {createUser.isPending ? 'Đang tạo…' : 'Tạo tài khoản'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
