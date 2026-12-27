import * as React from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, QrCode, Send, ShieldCheck } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { siteImage } from '@/lib/siteImage'

interface AuthShellProps {
  mode: 'login' | 'register' | 'recovery'
  title: string
  subtitle: string
  redirectParam?: string | null
  children: React.ReactNode
}

const TRUST_HIGHLIGHTS = [
  {
    icon: QrCode,
    text: 'Truy xuất minh bạch 5 công đoạn làm tranh bằng mã QR lô in',
  },
  {
    icon: ShieldCheck,
    text: 'Hộ nghệ nhân Song Hồ được Ban Quản lý xác minh hồ sơ',
  },
  {
    icon: Send,
    text: 'Đặt in sỉ trực tiếp qua yêu cầu báo giá (RFQ) đa xưởng',
  },
] as const

export function AuthShell({
  mode,
  title,
  subtitle,
  redirectParam,
  children,
}: AuthShellProps) {
  const redirectQuery =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? `?redirect=${encodeURIComponent(redirectParam)}`
      : ''

  return (
    <section className="flex min-h-[calc(100dvh-74px)] items-center justify-center bg-background px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <div className="grid w-full max-w-[1040px] min-h-[852px] sm:min-h-[700px] overflow-hidden rounded-2xl border border-frame-border bg-card shadow-[var(--primitive-shadow-panel)] lg:grid-cols-12">
        {/* Left Editorial Brand Panel */}
        <aside
          aria-label="Giới thiệu triển lãm Đông Hồ"
          className="relative hidden flex-col justify-between overflow-hidden bg-foreground p-8 text-background lg:col-span-5 lg:flex"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -bottom-10 select-none font-serif text-[14rem] font-bold leading-none text-background/[0.04]"
          >
            Hồ
          </span>

          <div className="relative z-10">
            <p className="editorial-eyebrow text-hoe">Triển lãm số · Song Hồ, Bắc Ninh</p>
            <h2 className="mt-3 font-serif text-2xl font-semibold leading-snug text-background">
              Gìn giữ nét khắc mộc bản trên giấy điệp
            </h2>
          </div>

          <figure className="relative z-10 my-4 flex flex-col items-center">
            <div className="rounded-xl border border-hoe/40 bg-paper-mat p-2.5 shadow-[0_18px_36px_rgba(0,0,0,0.35)]">
              <div className="overflow-hidden rounded-lg border-2 border-primary bg-background">
                <img
                  src={siteImage('artworks/ga-dai-cat.webp')}
                  alt="Tranh dân gian Đông Hồ Gà Đại Cát trên nền giấy điệp"
                  width={500}
                  height={684}
                  className="block h-[270px] w-auto object-contain"
                />
              </div>
            </div>
            <figcaption className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center text-[11px] text-hoe-light">
              <span className="font-[family-name:var(--font-artwork)] font-semibold">
                Gà Đại Cát · Ấn bản giấy điệp thủ công
              </span>
              <span aria-hidden="true" className="text-hoe/60">
                ·
              </span>
              <span className="font-mono text-hoe">500+ năm</span>
            </figcaption>
          </figure>

          <ul className="relative z-10 space-y-2 border-t border-white/10 pt-4 text-xs leading-relaxed text-background/80">
            {TRUST_HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 size-4 shrink-0 text-hoe" aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </aside>

        {/* Right Form Column */}
        <div className="flex flex-col p-6 sm:p-8 lg:col-span-7 lg:px-10 lg:py-9">
          <nav
            aria-label="Chuyển đổi đăng nhập và đăng ký"
            className="grid grid-cols-2 rounded-xl border border-frame-border bg-paper-card p-1"
          >
            <Link
              to={`/login${redirectQuery}`}
              aria-current={mode === 'login' ? 'page' : undefined}
              className={cn(
                'flex min-h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors',
                mode === 'login'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-ink-muted hover:text-foreground',
              )}
            >
              Đăng nhập
            </Link>
            <Link
              to={`/register${redirectQuery}`}
              aria-current={mode === 'register' ? 'page' : undefined}
              className={cn(
                'flex min-h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors',
                mode === 'register'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-ink-muted hover:text-foreground',
              )}
            >
              Đăng ký
            </Link>
          </nav>

          <div className="mt-5">
            <h1
              id="main-content"
              tabIndex={-1}
              className="font-serif text-2xl font-bold leading-tight text-ink-warm sm:text-[1.75rem]"
            >
              {title}
            </h1>
            <p className="mt-1.5 min-h-[2.5rem] text-sm leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          </div>

          <div className="mt-5 flex flex-1 flex-col">{children}</div>
        </div>
      </div>
    </section>
  )
}

interface AuthFieldProps {
  id: string
  label: string
  labelAction?: React.ReactNode
  error?: string
  hint?: string
  children: React.ReactNode
}

export function AuthField({ id, label, labelAction, error, hint, children }: AuthFieldProps) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-semibold text-foreground">
          {label}
        </Label>
        {labelAction}
      </div>
      {children}
      <div className="min-h-[18px]">
        {error ? (
          <p id={`${id}-error`} role="alert" className="text-xs leading-tight text-destructive">
            {error}
          </p>
        ) : hint ? (
          <p className="text-xs leading-tight text-muted-foreground">{hint}</p>
        ) : null}
      </div>
    </div>
  )
}

export const PasswordInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<typeof Input>, 'type'>
>(function PasswordInput({ className, ...props }, ref) {
  const [visible, setVisible] = React.useState(false)

  return (
    <div className="relative">
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        className={cn('h-10 pr-10', className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
      </button>
    </div>
  )
})
