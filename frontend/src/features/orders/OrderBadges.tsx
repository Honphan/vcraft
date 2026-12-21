import { Badge } from '@/components/ui/badge'
import { payments, statuses, type Order } from './api'

export function OrderBadges({ order }: { order: Order }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Badge
        variant={
          order.status === 'CANCELLED' ? 'destructive' : order.status === 'DELIVERED' ? 'default' : 'secondary'
        }
      >
        {statuses[order.status]}
      </Badge>
      <Badge variant="outline">{payments[order.paymentStatus]}</Badge>
    </div>
  )
}
