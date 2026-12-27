import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ExternalLink, MailCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usePageTitle } from '@/hooks/usePageTitle'
import { getErrorMessage } from '@/lib/api-client'
import type { ForgotPasswordResponse } from '../api'
import { AuthField, AuthShell } from '../components/AuthShell'
import { useForgotPassword } from '../hooks'
import { forgotPasswordSchema, type ForgotPasswordInput } from '../schemas'

/** Chuyển liên kết đặt lại cùng origin thành đường dẫn nội bộ để điều hướng không tải lại trang. */
function toInternalResetPath(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (parsed.origin === window.location.origin) {
      return `${parsed.pathname}${parsed.search}`
    }
  } catch {
    // Không phải URL tuyệt đối
  }
  return null
}

export default function ForgotPasswordPage() {
  usePageTitle('Quên mật khẩu')
  const [params] = useSearchParams()
  const redirectParam = params.get('redirect')
  const forgot = useForgotPassword()
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) })

  const redirectQuery =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? `?redirect=${encodeURIComponent(redirectParam)}`
      : ''

  const onSubmit = handleSubmit(async (values) => {
    const data = await forgot.mutateAsync({ email: values.email.trim() })
    setSubmittedEmail(values.email.trim())
    setResult(data)
  })

  const previewPath = result?.previewUrl ? toInternalResetPath(result.previewUrl) : null

  return (
    <AuthShell
      mode="recovery"
      title="Khôi phục mật khẩu"
      subtitle="Nhập email đăng ký tài khoản để nhận liên kết đặt lại mật khẩu (hiệu lực 15 phút, dùng một lần)."
      redirectParam={redirectParam}
    >
      {result ? (
        <div className="flex flex-1 flex-col gap-4">
          <div
            role="status"
            className="rounded-xl border border-cham/30 bg-cham-soft/60 p-4 text-sm text-foreground"
          >
            <div className="flex items-start gap-3">
              <MailCheck className="mt-0.5 size-5 shrink-0 text-cham" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-semibold text-ink-warm">Đã tiếp nhận yêu cầu</p>
                <p className="leading-relaxed text-muted-foreground">{result.message}</p>
                {submittedEmail && (
                  <p className="text-xs text-muted-foreground">
                    Email đã nhập: <strong className="text-foreground">{submittedEmail}</strong>
                  </p>
                )}
              </div>
            </div>
          </div>

          {result.previewUrl && (
            <div className="space-y-2.5 rounded-xl border border-hoe/60 bg-hoe/12 p-4 text-sm">
              <p className="font-semibold text-ink-warm">
                Chế độ chạy thử cục bộ (chưa cấu hình SMTP)
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Hệ thống chưa cấu hình máy chủ email nên hiển thị trực tiếp liên kết đặt lại mật khẩu để bạn kiểm thử:
              </p>
              {previewPath ? (
                <Button asChild size="sm" className="antique-btn antique-btn-primary rounded-[3px]">
                  <Link to={previewPath}>Mở trang đặt lại mật khẩu</Link>
                </Button>
              ) : (
                <Button asChild size="sm" className="antique-btn antique-btn-primary rounded-[3px]">
                  <a href={result.previewUrl}>
                    Mở trang đặt lại mật khẩu
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setResult(null)
                forgot.reset()
              }}
            >
              Gửi lại cho email khác
            </Button>
            <Button asChild variant="ghost">
              <Link to={`/login${redirectQuery}`}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                Quay lại đăng nhập
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-3" noValidate>
          <AuthField
            id="email"
            label="Email tài khoản"
            hint="Nếu có tài khoản tương ứng, liên kết đặt lại mật khẩu sẽ được gửi tới hộp thư này."
            error={errors.email?.message}
          >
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

          <div className="min-h-[22px]">
            {forgot.isError && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {getErrorMessage(forgot.error)}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={forgot.isPending}
            className="antique-btn antique-btn-primary h-11 w-full rounded-[3px]"
          >
            {forgot.isPending ? 'Đang gửi yêu cầu…' : 'Gửi liên kết đặt lại mật khẩu'}
          </Button>

          <p className="mt-auto pt-4 text-center text-sm text-muted-foreground">
            Nhớ lại mật khẩu rồi?{' '}
            <Link to={`/login${redirectQuery}`} className="font-semibold text-primary hover:underline">
              Quay lại đăng nhập
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
