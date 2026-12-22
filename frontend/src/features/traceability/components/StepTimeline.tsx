import type { ReactNode } from 'react'
import { formatDate, imageVariant } from '@/lib/format'
import type { ProductionStep } from '@/types/api'
import { LABELS } from '@/types/enums'

interface StepTimelineProps {
  steps: ProductionStep[]
  renderStepFooter?: (step: ProductionStep) => ReactNode
}

/** Dòng thời gian các công đoạn của một lô (dùng ở trang QR và trang quản lý lô). */
export function StepTimeline({ steps, renderStepFooter }: StepTimelineProps) {
  if (steps.length === 0) return <p className="text-muted-foreground">Chưa ghi công đoạn nào.</p>
  return (
    <ol className="relative space-y-8 border-l-2 border-primary/30 pl-6">
      {steps.map((s) => {
        const images = s.images ?? []
        return (
          <li key={s.id} className="relative">
            <span className="absolute top-1.5 -left-[31px] size-3.5 rounded-full border-2 border-background bg-primary" />
            <p className="text-xs tracking-wider text-muted-foreground uppercase">
              {formatDate(s.occurredAt)} · {LABELS[s.kind]}
            </p>
            <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
            {s.description && <p className="mt-1 text-muted-foreground">{s.description}</p>}
            {images.length > 0 && (
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {images.map((img) => (
                  <img
                    key={img.id}
                    src={imageVariant(img.url, 'medium')}
                    alt={img.alt ?? s.title}
                    loading="lazy"
                    className="h-32 rounded-md border border-border object-cover"
                  />
                ))}
              </div>
            )}
            {renderStepFooter?.(s)}
          </li>
        )
      })}
    </ol>
  )
}
