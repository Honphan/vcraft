import * as React from 'react'
import { Link } from 'react-router-dom'
import { QrCode } from 'lucide-react'
import { PROCESS_STEPS } from '@/features/home/data/homeContent'

export function CraftProcessSection() {
  const [activeStepIdx, setActiveStepIdx] = React.useState(0)
  const activeStep = PROCESS_STEPS[activeStepIdx]

  return (
    <section id="quy-trinh" className="relative overflow-x-clip bg-foreground py-20 text-background lg:py-28">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-10 right-8 select-none font-serif text-[22rem] italic font-bold leading-none text-background/[0.03]"
      >
        in
      </span>

      <div className="relative mx-auto max-w-[1400px] px-5 sm:px-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-eyebrow text-hoe">Nghề in ván khắc &amp; nhật ký QR</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.22] text-background sm:text-4xl lg:text-[2.75rem]">
              Năm bước, một bức tranh Đông Hồ
            </h2>
          </div>
          <Link
            to="/trace/DH-2026-001"
            className="antique-btn antique-btn-outline-dark inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[3px] px-5 py-2.5 text-sm font-medium"
          >
            <QrCode className="size-4" aria-hidden="true" />
            Xem nhật ký lô mẫu DH-2026-001
          </Link>
        </div>

        <div className="mt-14 grid items-start gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="lg:sticky lg:top-28">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-[0_28px_60px_rgba(0,0,0,0.45)]">
              <div className="relative aspect-[4/3] overflow-hidden">
                <img
                  key={activeStep.img}
                  src={activeStep.img}
                  alt={activeStep.title}
                  width={800}
                  height={600}
                  loading="lazy"
                  className="h-full w-full object-cover transition-opacity duration-300"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground via-foreground/90 to-transparent px-6 pt-20 pb-5">
                  <p className="text-xs font-semibold text-hoe">
                    Bước <span className="font-mono">{activeStep.num}/05</span> · {activeStep.subtitle}
                  </p>
                  <p className="mt-1.5 font-sans text-[15px] leading-[1.55] text-background/95">
                    {activeStep.caption}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <ol className="divide-y divide-white/10 border-b border-white/10">
            {PROCESS_STEPS.map((step, index) => {
              const isActive = index === activeStepIdx
              return (
                <li key={step.num} className="relative">
                  {isActive && (
                    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-hoe" />
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveStepIdx(index)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`group flex w-full items-start gap-4 py-5 text-left transition-opacity duration-200 sm:gap-6 sm:py-7 cursor-pointer ${
                      isActive ? 'opacity-100' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <span
                      className={`font-mono text-2xl font-bold leading-none tabular-nums sm:text-4xl ${
                        isActive ? 'text-hoe' : 'text-background/75'
                      }`}
                    >
                      {step.num}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-serif text-xl font-semibold text-background sm:text-2xl">
                        {step.title}
                      </h3>
                      <p className="mt-2 font-sans text-base leading-[1.65] text-background/85 sm:text-[17px]">
                        {step.desc}
                      </p>
                    </div>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
