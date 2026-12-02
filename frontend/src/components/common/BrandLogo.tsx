import { cn } from '@/lib/utils'

export type LogoTone = 'color' | 'reversed'

interface BrandLogoMarkProps {
  tone?: LogoTone
  size?: number
  className?: string
}

export function BrandLogoMark({ tone = 'color', size = 50, className }: BrandLogoMarkProps) {
  const isReversed = tone === 'reversed'
  const lineInk = '#1B1716'
  const innerLine = '#1B1716'
  const bodyOchre = '#BA7E3E'
  const shadeSienna = '#834F22'
  const wingOchre = '#9A5F28'
  const collarCream = '#DFBE86'
  const legBack = '#A86E34'
  const legFront = '#C08546'
  const tailCream = '#EFE1C4'
  const tailLight = '#E5CFA5'
  const tailGold = '#D7B47C'
  const tailMid = '#A96E32'
  const tailDeep = '#9E632B'
  const combRed = '#9E2A2B'
  const wattleHighlight = '#D6685C'
  const chestCream = '#FAF4E6'
  const beakGold = '#D4A14E'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      shapeRendering="geometricPrecision"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      {isReversed && (
        <rect
          x="10"
          y="10"
          width="140"
          height="140"
          rx="14"
          fill="#FAF6EE"
          stroke="#EAD7B0"
          strokeWidth="2.5"
        />
      )}
      <g transform={isReversed ? 'translate(8, 8) scale(0.9)' : undefined}>
        {/* 1. Sweeping 7-plume antique sickle tail */}
        <path
          d="M72 74 C65 34 38 16 13 30 C3 36 1 50 5 61 C9 52 15 47 21 45 C11 54 7 67 11 78 C15 70 20 65 26 63 C17 72 15 84 19 94 C23 86 28 81 34 79 C26 88 26 98 31 106 C35 98 40 94 46 92 C40 99 40 107 46 113 C52 105 60 101 72 99 Z"
          fill={lineInk}
        />
        <path
          d="M68 68 C61 35 37 22 16 34 C10 38 7 44 8 51 C17 38 33 33 48 40 C57 44 63 54 66 68 Z"
          fill={tailCream}
        />
        <path
          d="M65 72 C55 46 33 38 18 51 C13 56 11 63 12 70 C21 55 36 50 50 55 C57 58 62 64 64 72 Z"
          fill={bodyOchre}
        />
        <path
          d="M64 77 C52 59 31 55 20 68 C17 73 16 79 18 85 C26 72 39 67 52 70 C57 71 61 74 63 78 Z"
          fill={tailLight}
        />
        <path
          d="M64 83 C51 71 33 70 24 83 C21 88 22 93 25 97 C32 86 43 82 55 83 C59 83 62 84 64 86 Z"
          fill={tailMid}
        />
        <path
          d="M66 89 C53 83 39 85 32 96 C31 99 32 102 35 104 C41 95 50 92 63 92 Z"
          fill={tailGold}
        />
        <path
          d="M68 95 C57 93 48 97 44 106 C44 108 45 109 47 110 C52 103 59 100 68 99 Z"
          fill={tailDeep}
        />
        <path
          d="M61 58 C52 37 35 31 19 37 M58 67 C48 51 33 48 21 56 M57 75 C46 65 34 65 25 73 M58 84 C49 78 39 79 31 86"
          stroke={innerLine}
          strokeWidth="1.25"
        />

        {/* 2. Sinewy antique legs */}
        <path
          d="M77 113 C75 120 73.5 126 73 132 L66 129 L71.5 134.5 L56 140 L72 138 L67 148.5 L75.5 139.5 L88 142 L78 135 C79.5 128 81 121 83.5 115 Z"
          fill={legBack}
          stroke={lineInk}
          strokeWidth="2.2"
          strokeLinejoin="miter"
          strokeMiterlimit={3.5}
        />
        <path
          d="M94 114 C97 121 98.5 127 99 133.5 L91 130 L97 136 L84 144 L99 140 L102.5 152 L104.5 140.5 L120 142 L104.5 135 C104.5 128 104.5 121 104 114 Z"
          fill={legFront}
          stroke={lineInk}
          strokeWidth="2.2"
          strokeLinejoin="miter"
          strokeMiterlimit={3.5}
        />
        <path
          d="M74.5 126 H79 M74 130 H78.5 M99 125 H103.5 M99.5 129.5 H104"
          stroke={innerLine}
          strokeWidth="1.2"
        />

        {/* 3. Regal arched woodcut body & chest */}
        <path
          d="M99 23 C92 28 88 39 84 52 C80 61 74 67 66 70 C57 73 52 84 54 95 C57 109 70 119 89 119 C96 119 102 118 107 115 C122 108 131 94 130 78 C129 65 123 55 119 47 C121 39 123 31 119 24 C115 18 106 17 99 23 Z"
          fill={bodyOchre}
          stroke={lineInk}
          strokeWidth="3.2"
          strokeLinejoin="miter"
          strokeMiterlimit={3}
        />
        <path
          d="M117 50 C124 60 127 72 125 84 C123 97 114 108 99 113 C109 104 114 92 114 78 C114 67 113 57 117 50 Z"
          fill={chestCream}
        />
        <path
          d="M113 63 L118 65 M114 70 L119 72 M114 77 L119 79 M112 84 L117 86 M109 91 L114 93 M105 98 L110 100"
          stroke={shadeSienna}
          strokeWidth="1.25"
        />
        <path
          d="M57 96 C61 108 74 116 90 116 C98 116 105 114 111 110 C99 112 84 110 73 104 C66 100 61 98 57 96 Z"
          fill={shadeSienna}
        />
        <path
          d="M72 112 L75 117 L79 113 L83 118 L87 114 M92 113 L96 118 L100 114 L104 118 L108 113"
          stroke={innerLine}
          strokeWidth="1.5"
          strokeLinejoin="miter"
        />

        {/* 4. Neck hackles */}
        <path
          d="M86 49 C95 53 106 53 116 48 L120 62 L114.5 58 L111.5 67.5 L105.5 61.5 L100.5 70 L95.5 62.5 L89.5 69.5 L85.5 62.5 L78.5 67.5 Z"
          fill={collarCream}
          stroke={lineInk}
          strokeWidth="1.9"
          strokeLinejoin="miter"
          strokeMiterlimit={3}
        />
        <path
          d="M91 42 L86.5 59 M97 43 L93.5 63.5 M103 44 L100.8 65.5 M109 45 L108.5 63.5 M114 46 L115.5 58"
          stroke={innerLine}
          strokeWidth="1.4"
        />

        {/* 5. Wing */}
        <path
          d="M56 92 C64 83 78 78 96 79 C100 87 95 97 83 102 C71 106 59 104 48 105 L53.5 98 L46 96.5 Z"
          fill={wingOchre}
          stroke={lineInk}
          strokeWidth="2.4"
          strokeLinejoin="miter"
          strokeMiterlimit={3}
        />
        <path
          d="M53 97 L84 87 M55 101 L86 93 M62 103 L82 98"
          stroke={innerLine}
          strokeWidth="1.6"
        />
        <path d="M59 92 L78 85 M61 96 L80 90" stroke={tailCream} strokeWidth="1.2" />
        <path d="M81 74 C85 87 98 94 109 87 C106 79 96 72 81 74 Z" fill={innerLine} />
        <path
          d="M85 73 C91 67 103 69 108 76 C110 81 106 85 99 84 C92 83 87 78 85 73 Z"
          fill={chestCream}
          stroke={lineInk}
          strokeWidth="2.2"
          strokeLinejoin="miter"
        />
        <path d="M91 74 C95 72 101 73 104 77" stroke={bodyOchre} strokeWidth="1.2" />

        {/* 6. Comb */}
        <path
          d="M93 24 C88 18 90 10 97 12 C99 4 107 4 109 11 C113 6 121 8 119 15 C125 12 130 16 126 22 C129 24 126 28 120 28 C112 28.5 102 27.5 93 24 Z"
          fill={combRed}
          stroke={lineInk}
          strokeWidth="2.5"
          strokeLinejoin="miter"
          strokeMiterlimit={3}
        />
        <path
          d="M97 16.5 L99.5 23.5 M106 11.5 L106 23.5 M114.5 14 L113.5 23.5 M121 19.5 L118.5 24.5"
          stroke={innerLine}
          strokeWidth="1.25"
        />

        {/* 7. Beak */}
        <path
          d="M120 26.5 C127 26.5 135 28.5 139.5 32.5 L123 34 L134 37.2 C128.5 38.8 124 38.8 119 37.2 Z"
          fill={beakGold}
          stroke={lineInk}
          strokeWidth="2.2"
          strokeLinejoin="miter"
          strokeMiterlimit={3.5}
        />
        <path d="M121 33 L133 33" stroke={innerLine} strokeWidth="1.25" />

        {/* 8. Wattle */}
        <path
          d="M115 38.5 C122 37.5 128 42.5 126 49.5 C124 55.5 117 57.5 112 53.5 C109 49.5 110 40.5 115 38.5 Z"
          fill={combRed}
          stroke={lineInk}
          strokeWidth="2.4"
          strokeLinejoin="miter"
        />
        <path
          d="M116 43.5 C119 43.5 121 46.5 120 50.5"
          stroke={wattleHighlight}
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* 9. Eye */}
        <path
          d="M104 32.5 C108 28 114.5 28 118 32.5 C114.5 36 108 36 104 32.5 Z"
          fill={chestCream}
          stroke={lineInk}
          strokeWidth="2"
          strokeLinejoin="miter"
        />
        <circle cx="111.5" cy="32.1" r="2.2" fill={innerLine} />
        <circle cx="112.2" cy="31.4" r="0.65" fill={chestCream} />
        <path d="M102 29 C107 26 114 26 119 29" stroke={innerLine} strokeWidth="1.75" />
      </g>
    </svg>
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
  const line1Color = isReversed ? 'text-[#EAD7B0]' : 'text-foreground/75'
  const line2Color = isReversed ? 'text-[#FAF6EE]' : 'text-foreground'
  const subColor = isReversed ? 'text-[#FAF6EE]/65' : 'text-muted-foreground'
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
