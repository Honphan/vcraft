import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api-client'
import { useAuthStore } from '@/stores/auth.store'
import { AuthField, PasswordInput } from '../components/AuthShell'
import { postLoginPathFor, useChangePassword } from '../hooks'
import { changePasswordSchema, type ChangePasswordInput } from '../schemas'

const FIELDS = [
  { id: 'currentPassword', label: 'Mật khẩu hiện tại', autoComplete: 'current-password', hint: undefined },
  { id: 'newPassword', label: 'Mật khẩu mới', autoComplete: 'new-password', hint: 'Tối thiểu 8 ký tự' },
  { id: 'confirmPassword', label: 'Nhập lại mật khẩu mới', autoComplete: 'new-password', hint: undefined },
] as const

export default function ChangePasswordPage() {
  const navigate = useNavigate()
  const mustChange = useAuthStore((s) => s.user?.mustChangePassword)
  const change = useChangePassword()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) })

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      const { user } = await change.mutateAsync({ currentPassword, newPassword })
      toast.success('Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.')
      navigate(postLoginPathFor(user.role), { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <div id="main-content" tabIndex={-1} className="mx-auto w-full max-w-lg px-5 py-12 sm:px-10">
      <PageHeader title="Đổi mật khẩu" description="Các thiết bị khác đang đăng nhập sẽ bị đăng xuất" />
      {mustChange && (
        <p role="status" className="mb-6 rounded-md border border-hoe bg-hoe/15 p-3 text-sm">
          Bạn đang dùng mật khẩu tạm. Hãy đặt mật khẩu mới để tiếp tục sử dụng.
        </p>
      )}
      <form onSubmit={(e) => void onSubmit(e)} className="grid gap-3" noValidate>
        {FIELDS.map(({ id, label, autoComplete, hint }) => (
          <AuthField key={id} id={id} label={label} error={errors[id]?.message} hint={hint}>
            <PasswordInput
              id={id}
              autoComplete={autoComplete}
              aria-invalid={Boolean(errors[id])}
              aria-describedby={errors[id] ? `${id}-error` : undefined}
              {...register(id)}
            />
          </AuthField>
        ))}
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? 'Đang lưu…' : 'Đổi mật khẩu'}
        </Button>
      </form>
    </div>
  )
}
