import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useWorkshopRefundCount } from '../hooks'

/** Số yêu cầu hoàn tiền BQL đã chuyển xuống xưởng, hiện cạnh mục Hoàn tiền của nghệ nhân. */
export function PendingWorkshopRefundsBadge() {
  const { data: count } = useWorkshopRefundCount()
  const previous = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (count === undefined) return
    if (previous.current !== undefined && count > previous.current)
      toast.info('Có yêu cầu hoàn tiền mới từ Ban quản lý', {
        description: 'Vui lòng kiểm tra tài khoản khách, hoàn tiền và gửi thông tin giao dịch lên duyệt.',
      })
    previous.current = count
  }, [count])

  if (!count) return null
  return (
    <span className="ml-auto min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-xs font-semibold text-primary-foreground tabular-nums">
      {count > 99 ? '99+' : count}
      <span className="sr-only"> yêu cầu hoàn tiền chờ xưởng xử lý</span>
    </span>
  )
}
