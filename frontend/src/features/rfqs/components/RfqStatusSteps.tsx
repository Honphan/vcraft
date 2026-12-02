import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LABELS, RfqStatus } from '@/types/enums'

const FLOW: RfqStatus[] = [
  RfqStatus.DRAFT,
  RfqStatus.SENT,
  RfqStatus.BIDDING,
  RfqStatus.ACCEPTED,
  RfqStatus.IN_PRODUCTION,
  RfqStatus.DELIVERED,
]

/** Thanh tiến trình của Quotation State Machine. */
export function RfqStatusSteps({ status }: { status: RfqStatus }) {
  if (status === RfqStatus.CANCELLED) {
    return <p className="font-medium text-destructive">Yêu cầu đã bị huỷ</p>
  }
  const current = FLOW.indexOf(status)
  return (
    <ol className="flex flex-wrap gap-2 text-xs">
      {FLOW.map((s, i) => (
        <li
          key={s}
          className={cn(
            'flex items-center gap-1 rounded-full border px-3 py-1',
            i < current && 'border-primary/40 text-primary',
            i === current && 'border-primary bg-primary text-primary-foreground',
            i > current && 'text-muted-foreground',
          )}
        >
          {i < current && <Check className="size-3" />}
          {LABELS[s]}
        </li>
      ))}
    </ol>
  )
}
