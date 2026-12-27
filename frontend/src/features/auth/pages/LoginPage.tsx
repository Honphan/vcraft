import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, ShieldCheck, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { AuthField, AuthShell, PasswordInput } from '../components/AuthShell'
import { usePageTitle } from '@/hooks/usePageTitle'
import { PASSWORD_PATH, postLoginPathFor, useLogin } from '../hooks'
import { loginSchema, type LoginInput } from '../schemas'

const ROLE_GUIDES = [
  {
    icon: ShoppingBag,
    title: 'Khách hàng',
    desc: 'Gom mẫu tranh và gửi yêu cầu báo giá sỉ (RFQ).',
  },
  {
    icon: Building2,
    title: 'Nghệ nhân',
    desc: 'Quản lý xưởng, tác phẩm và nhật ký lô in QR.',
  },
  {
    icon: ShieldCheck,
    title: 'Ban Quản lý',
    desc: 'Duyệt hồ sơ xưởng và điều phối đơn làng nghề.',
  },
] as const

export default function LoginPage() {
  usePageTitle('Đăng nhập')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirectParam = params.get('redirect')
  const login = useLogin()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) })

  const onSubmit = handleSubmit(async (values) => {
    const { user } = await login.mutateAsync(values)
    if (user.mustChangePassword) {
      navigate(PASSWORD_PATH, { replace: true })
      return
    }
    // Chỉ chấp nhận đường dẫn nội bộ để tránh open redirect
    navigate(
      redirectParam?.startsWith('/') && !redirectParam.startsWith('//')
        ? redirectParam
        : postLoginPathFor(user.role),
      { replace: true },
    )
  })

  const redirectQuery =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? `?redirect=${encodeURIComponent(redirectParam)}`
      : ''

  return (
    <AuthShell
      mode="login"
      title="Chào mừng trở lại"
      subtitle="Đăng nhập để theo dõi đơn báo giá, quản lý xưởng hoặc duyệt hồ sơ làng nghề."
      redirectParam={redirectParam}
    >
      <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-3" noValidate>
        <AuthField id="email" label="Email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="ten@vcraft.vn"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className="h-10"
            {...register('email')}
          />
        </AuthField>

        <AuthField
          id="password"
          label="Mật khẩu"
          labelAction={
            <Link
              to={`/forgot-password${redirectQuery}`}
              className="text-xs font-medium text-primary hover:underline"
            >
              Quên mật khẩu?
            </Link>
          }
          error={errors.password?.message}
        >
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu của bạn…"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'password-error' : undefined}
            {...register('password')}
          />
        </AuthField>

        <div className="min-h-[22px]">
          {login.isError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {getErrorMessage(login.error)}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={login.isPending}
          className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]"
        >
          {login.isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>

        <div className="mt-1.5 rounded-xl border border-frame-border bg-paper-card/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Cổng làm việc theo vai trò
          </p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-3">
            {ROLE_GUIDES.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="flex items-start gap-2 text-xs">
                <Icon className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <strong className="block font-semibold text-ink-warm">{title}</strong>
                  <span className="text-[11px] leading-snug text-muted-foreground">{desc}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-auto pt-4 text-center text-sm text-muted-foreground">
          Chưa có tài khoản?{' '}
          <Link to={`/register${redirectQuery}`} className="font-semibold text-primary hover:underline">
            Đăng ký tài khoản mới
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
