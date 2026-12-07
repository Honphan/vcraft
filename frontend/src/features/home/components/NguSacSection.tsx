import * as React from 'react'
import { NGU_SAC_PIGMENTS } from '@/features/home/data/homeContent'

export function NguSacSection() {
  const [activePigmentId, setActivePigmentId] = React.useState('do')
  const activePigment =
    NGU_SAC_PIGMENTS.find((p) => p.id === activePigmentId) ?? NGU_SAC_PIGMENTS[2]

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
          className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-5"
        >
          {NGU_SAC_PIGMENTS.map((pigment) => {
            const selected = pigment.id === activePigment.id
            return (
              <button
                key={pigment.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setActivePigmentId(pigment.id)}
                style={pigment.isDiep ? undefined : { backgroundColor: pigment.cssVar }}
                className={`relative flex h-44 flex-col justify-end overflow-hidden rounded-xl border p-5 text-left transition-all duration-200 sm:h-56 cursor-pointer ${
                  pigment.isDiep ? 'diep-sheen border-border' : 'border-black/10'
                } ${
                  selected
                    ? 'scale-[1.02] ring-2 ring-primary ring-offset-4 ring-offset-background'
                    : 'hover:-translate-y-1'
                }`}
              >
                <span
                  className={`font-serif text-xl font-semibold ${
                    pigment.textLight ? 'text-background' : 'text-foreground'
                  }`}
                >
                  {pigment.name}
                </span>
                <span
                  translate="no"
                  className={`mt-1 font-mono text-xs tracking-wider ${
                    pigment.textLight ? 'text-background/75' : 'text-foreground/70'
                  }`}
                >
                  {pigment.hexLabel}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-7 flex flex-col items-start gap-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--primitive-shadow-frame)] sm:flex-row sm:items-center sm:p-8">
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
