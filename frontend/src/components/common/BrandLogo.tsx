import { cn } from '@/lib/utils'

export type LogoTone = 'color' | 'reversed'

interface BrandLogoMarkProps {
  tone?: LogoTone
  size?: number
  className?: string
}

export function BrandLogoMark({ tone = 'color', size = 50, className }: BrandLogoMarkProps) {
  const isReversed = tone === 'reversed'

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        isReversed && 'rounded-xl border border-hoe-light/60 bg-diep p-1',
        className,
      )}
    >
      <img
        src="/brand/logo-icon.svg"
        alt=""
        width={size}
        height={size}
        className="shrink-0 object-contain"
        aria-hidden="true"
      />
    </span>
  )
}

export function BrandLogo({
  tone = 'color',
  size = 'md',
  subtitle,
  className,
}: {
  tone?: LogoTone
  size?: 'sm' | 'md' | 'lg'
  subtitle?: string
  className?: string
}) {
  const isReversed = tone === 'reversed'
  const line1Color = isReversed ? 'text-hoe-light' : 'text-foreground/75'
  const line2Color = isReversed ? 'text-diep' : 'text-foreground'
  const subColor = isReversed ? 'text-diep/65' : 'text-muted-foreground'
  const markSize = size === 'lg' ? 62 : size === 'sm' ? 40 : 48

  return (
    <span className={cn('inline-flex items-center gap-2.5 sm:gap-3', className)}>
      <BrandLogoMark tone={tone} size={markSize} />
      <span className="flex flex-col leading-[1.16]">
        <span
          translate="no"
          className={cn(
            'font-serif font-bold tracking-[0.04em]',
            size === 'lg' ? 'text-[1.1rem]' : size === 'sm' ? 'text-[0.72rem]' : 'text-[0.84rem]',
            line1Color,
          )}
        >
          LÀNG TRANH
        </span>
        <span
          translate="no"
          className={cn(
            'mt-0.5 font-serif font-bold tracking-[0.015em]',
            size === 'lg' ? 'text-[1.65rem]' : size === 'sm' ? 'text-[1.05rem]' : 'text-[1.3rem]',
            line2Color,
          )}
        >
          ĐÔNG HỒ
        </span>
        {subtitle && (
          <span className={cn('mt-1 font-sans text-[11px] leading-snug', subColor)}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  )
}
