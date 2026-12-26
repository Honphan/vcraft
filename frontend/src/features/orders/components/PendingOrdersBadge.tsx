import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { OrderStatus } from '@/types/enums'
import { useWorkshopOrderCount } from '../hooks'

/** Số đơn chờ xưởng xác nhận, nằm ở menu nên trang nào của nghệ nhân cũng thấy. */
export function PendingOrdersBadge() {
  const { data: count } = useWorkshopOrderCount(OrderStatus.PENDING)
  const previous = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (count === undefined) return
    if (previous.current !== undefined && count > previous.current)
      toast.info('Có đơn hàng mới chờ xác nhận', { description: 'Xác nhận sớm, quá hạn đơn sẽ tự huỷ.' })
    previous.current = count
  }, [count])

  if (!count) return null
  return (
    <span className="ml-auto min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-xs font-semibold text-primary-foreground tabular-nums">
      {count > 99 ? '99+' : count}
      <span className="sr-only"> đơn chờ xác nhận</span>
    </span>
  )
}
