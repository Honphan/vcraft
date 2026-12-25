import * as React from 'react'
import { NGU_SAC_PIGMENTS } from '@/features/home/data/homeContent'

export function NguSacSection() {
  const [activePigmentId, setActivePigmentId] = React.useState('do')
  const radioRefs = React.useRef<(HTMLButtonElement | null)[]>([])
  const activePigment =
    NGU_SAC_PIGMENTS.find((p) => p.id === activePigmentId) ?? NGU_SAC_PIGMENTS[2]

  const handleRadioKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const total = NGU_SAC_PIGMENTS.length
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % total
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + total) % total
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = total - 1
    }

    if (nextIndex !== null) {
      event.preventDefault()
      setActivePigmentId(NGU_SAC_PIGMENTS[nextIndex].id)
      radioRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <section id="ngu-sac" className="bg-background py-20 lg:py-28">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-eyebrow text-primary">Ngũ sắc tự nhiên làng Hồ</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.22] sm:text-4xl lg:text-[2.75rem]">
              Màu không mua, màu tự mình lấy
            </h2>
          </div>
          <p className="max-w-md font-sans text-[17px] leading-[1.6] text-foreground/80">
            Chạm vào từng ô màu để khám phá nguồn nguyên liệu khoáng vật – thảo mộc dân gian tạo nên bảng màu truyền thống của Đông Hồ.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Chọn sắc liệu trong bảng Ngũ Sắc Đông Hồ"
          className="mt-10 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 lg:gap-5"
        >
          {NGU_SAC_PIGMENTS.map((pigment, index) => {
            const selected = pigment.id === activePigment.id
            const isLastOdd = index === NGU_SAC_PIGMENTS.length - 1
            return (
              <button
                key={pigment.id}
                ref={(el) => {
                  radioRefs.current[index] = el
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActivePigmentId(pigment.id)}
                onKeyDown={(e) => handleRadioKeyDown(e, index)}
                style={pigment.isDiep ? undefined : { backgroundColor: pigment.cssVar }}
                className={`relative flex h-36 flex-col justify-end overflow-hidden rounded-xl border p-4 text-left transition-all duration-200 sm:h-56 sm:p-5 cursor-pointer ${
                  isLastOdd ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  pigment.isDiep ? 'diep-sheen border-border' : 'border-black/10'
                } ${
                  selected
                    ? 'scale-[1.02] ring-2 ring-primary ring-offset-4 ring-offset-background'
                    : 'hover:-translate-y-1'
                }`}
              >
                <span
                  className={`font-serif text-xl font-semibold ${
                    pigment.textLight ? 'text-diep' : 'text-than'
                  }`}
                >
                  {pigment.name}
                </span>
                <span
                  translate="no"
                  className={`mt-1 font-mono text-xs tracking-wider ${
                    pigment.textLight ? 'text-diep/95' : 'text-than/85'
                  }`}
                >
                  {pigment.hexLabel}
                </span>
              </button>
            )
          })}
        </div>

        <div
          aria-live="polite"
          className="mt-7 flex flex-col items-start gap-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--primitive-shadow-frame)] sm:flex-row sm:items-center sm:p-8"
        >
          <div
            aria-hidden="true"
            style={activePigment.isDiep ? undefined : { backgroundColor: activePigment.cssVar }}
            className={`size-16 shrink-0 rounded-xl border border-border sm:size-20 ${
              activePigment.isDiep ? 'diep-sheen' : ''
            }`}
          />
          <div className="min-w-0 flex-1">
            <p className="editorial-eyebrow text-primary">
              {activePigment.name} · {activePigment.source}
            </p>
            <p className="mt-2 font-sans text-[17px] leading-[1.65] text-foreground sm:text-lg">
              &ldquo;{activePigment.story}&rdquo;
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
