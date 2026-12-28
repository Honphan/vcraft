import { Badge } from '@/components/ui/badge'
import { LABELS } from '@/types/enums'

const VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  APPROVED: 'default',
  ACTIVE: 'default',
  PUBLISHED: 'default',
  COMPLETED: 'default',
  DELIVERED: 'default',
  ACCEPTED: 'default',
  REFUNDED: 'default',
  REJECTED: 'destructive',
  LOCKED: 'destructive',
  CANCELLED: 'destructive',
  WITHDRAWN: 'outline',
  DRAFT: 'outline',
  ARCHIVED: 'outline',
}

/** Hiển thị trạng thái enum bằng nhãn tiếng Việt. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge variant={VARIANT[status] ?? 'secondary'}>{label ?? LABELS[status] ?? status}</Badge>
}
