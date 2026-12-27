import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/usePageTitle'
import { getErrorMessage } from '@/lib/api-client'
import { AuthField, AuthShell, PasswordInput } from '../components/AuthShell'
import { useResetPassword } from '../hooks'
import { resetPasswordSchema, type ResetPasswordInput } from '../schemas'

export default function ResetPasswordPage() {
  usePageTitle('Đặt lại mật khẩu')
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const resetPassword = useResetPassword()
  const [doneMessage, setDoneMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({ resolver: zodResolver(resetPasswordSchema) })

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    const res = await resetPassword.mutateAsync({ token, newPassword })
    toast.success('Đặt lại mật khẩu thành công')
    setDoneMessage(res.message)
  })

  return (
    <AuthShell
      mode="recovery"
      title="Đặt mật khẩu mới"
      subtitle="Sau khi cập nhật, toàn bộ phiên đăng nhập trên các thiết bị khác sẽ tự động đăng xuất để bảo vệ tài khoản."
    >
      {doneMessage ? (
        <div className="flex flex-1 flex-col gap-4">
          <div
            role="status"
            className="rounded-xl border border-cham/30 bg-cham-soft/60 p-4 text-sm text-foreground"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-cham" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-ink-warm">Đã cập nhật mật khẩu</p>
                <p className="leading-relaxed text-muted-foreground">{doneMessage}</p>
              </div>
            </div>
          </div>

          <Button asChild className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]">
            <Link to="/login">Đăng nhập bằng mật khẩu mới</Link>
          </Button>
        </div>
      ) : !token ? (
        <div className="flex flex-1 flex-col gap-4">
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Thiếu mã đặt lại mật khẩu</p>
                <p className="leading-relaxed">
                  Liên kết không đầy đủ hoặc không hợp lệ. Vui lòng gửi lại yêu cầu khôi phục mật khẩu mới.
                </p>
              </div>
            </div>
          </div>

          <Button asChild className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]">
            <Link to="/forgot-password">Yêu cầu liên kết mới</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-3" noValidate>
          <AuthField
            id="newPassword"
            label="Mật khẩu mới"
            hint="Tối thiểu 8 ký tự"
            error={errors.newPassword?.message}
          >
            <PasswordInput
              id="newPassword"
              autoComplete="new-password"
              placeholder="Nhập mật khẩu mới…"
              aria-invalid={Boolean(errors.newPassword)}
              aria-describedby={errors.newPassword ? 'newPassword-error' : undefined}
              {...register('newPassword')}
            />
          </AuthField>

          <AuthField
            id="confirmPassword"
            label="Nhập lại mật khẩu mới"
            error={errors.confirmPassword?.message}
          >
            <PasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới…"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined}
              {...register('confirmPassword')}
            />
          </AuthField>

          <div className="min-h-[22px]">
            {resetPassword.isError && (
              <div role="alert" className="space-y-1 text-sm font-medium text-destructive">
                <p>{getErrorMessage(resetPassword.error)}</p>
                <p className="text-xs font-normal">
                  <Link to="/forgot-password" className="font-semibold text-primary hover:underline">
                    Gửi lại yêu cầu liên kết đặt lại mật khẩu mới
                  </Link>
                </p>
              </div>
            )}
          </div>

          <Button
            type="submit"
            disabled={resetPassword.isPending}
            className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]"
          >
            {resetPassword.isPending ? 'Đang cập nhật…' : 'Xác nhận đặt lại mật khẩu'}
          </Button>

          <p className="mt-auto pt-4 text-center text-sm text-muted-foreground">
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Quay lại đăng nhập
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
