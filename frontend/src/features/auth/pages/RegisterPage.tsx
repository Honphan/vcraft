import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Palette, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usePageTitle } from '@/hooks/usePageTitle'
import { getErrorMessage } from '@/lib/api-client'
import { AuthField, AuthShell, PasswordInput } from '../components/AuthShell'
import { useRegister } from '../hooks'
import { registerSchema, type RegisterInput } from '../schemas'

export default function RegisterPage() {
  usePageTitle('Đăng ký tài khoản')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirectParam = params.get('redirect')
  const registerUser = useRegister()
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'BUYER' },
  })

  const selectedRole = useWatch({ control, name: 'role', defaultValue: 'BUYER' })

  const redirectQuery =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? `?redirect=${encodeURIComponent(redirectParam)}`
      : ''

  const onSubmit = handleSubmit(async ({ confirmPassword: _c, ...body }) => {
    await registerUser.mutateAsync(body)
    toast.success(
      body.role === 'ARTISAN'
        ? 'Đăng ký thành công. Tài khoản nghệ nhân sẽ hoạt động sau khi ban quản lý duyệt.'
        : 'Đăng ký thành công, mời bạn đăng nhập.',
    )
    navigate(`/login${redirectQuery}`)
  })

  return (
    <AuthShell
      mode="register"
      title="Tạo tài khoản mới"
      subtitle="Tham gia cộng đồng sưu tầm, đặt in sỉ và nghệ nhân làng tranh Đông Hồ."
      redirectParam={redirectParam}
    >
      <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-2.5" noValidate>
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-foreground">Bạn là</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                ['BUYER', 'Khách hàng', ShoppingBag],
                ['ARTISAN', 'Nghệ nhân', Palette],
              ] as const
            ).map(([value, label, Icon]) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary-soft sm:text-sm"
              >
                <input
                  type="radio"
                  value={value}
                  {...register('role')}
                  className="accent-primary"
                />
                <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </label>
            ))}
          </div>
          <p className="min-h-[2.25rem] text-xs leading-snug text-muted-foreground sm:min-h-[1.25rem]">
            {selectedRole === 'ARTISAN'
              ? 'Ban Quản lý sẽ xác minh bạn là hộ làm tranh trong làng trước khi kích hoạt xưởng.'
              : 'Dành cho khách sưu tầm, doanh nghiệp và trường học cần đặt in số lượng lớn.'}
          </p>
        </fieldset>

        <div className="grid gap-x-3.5 gap-y-2 sm:grid-cols-2">
          <AuthField id="fullName" label="Họ và tên" error={errors.fullName?.message}>
            <Input
              id="fullName"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? 'fullName-error' : undefined}
              className="h-10"
              {...register('fullName')}
            />
          </AuthField>

          <AuthField id="email" label="Email" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="ten@congty.vn"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              className="h-10"
              {...register('email')}
            />
          </AuthField>

          <AuthField id="password" label="Mật khẩu" error={errors.password?.message}>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự…"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password')}
            />
          </AuthField>

          <AuthField
            id="confirmPassword"
            label="Nhập lại mật khẩu"
            error={errors.confirmPassword?.message}
          >
            <PasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu…"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined}
              {...register('confirmPassword')}
            />
          </AuthField>
        </div>

        <div className="min-h-[22px]">
          {registerUser.isError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {getErrorMessage(registerUser.error)}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={registerUser.isPending}
          className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]"
        >
          {registerUser.isPending ? 'Đang tạo tài khoản…' : 'Đăng ký'}
        </Button>

        <p className="mt-auto pt-4 text-center text-sm text-muted-foreground">
          Đã có tài khoản?{' '}
          <Link to={`/login${redirectQuery}`} className="font-semibold text-primary hover:underline">
            Đăng nhập
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
