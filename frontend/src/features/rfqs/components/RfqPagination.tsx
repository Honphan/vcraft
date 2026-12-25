import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface RfqPaginationProps {
  page: number
  totalPages: number
  total: number
  onPageChange: (page: number) => void
  /** Tên danh sách cho trình đọc màn hình */
  label?: string
  /** Đơn vị đếm, ví dụ "đơn" */
  unit?: string
}

export function RfqPagination({
  page,
  totalPages,
  total,
  onPageChange,
  label = 'yêu cầu báo giá',
  unit = 'yêu cầu',
}: RfqPaginationProps) {
  if (totalPages <= 1) return null

  return (
    <nav
      aria-label={`Phân trang ${label}`}
      className="mt-8 flex items-center justify-between border-t border-border pt-6"
    >
      <p className="text-xs font-medium text-muted-foreground tabular-nums">
        Trang <strong>{page}</strong> / {totalPages} · {total} {unit}
      </p>
      <div className="flex items-center gap-2.5">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft aria-hidden="true" />
          Trang trước
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Trang sau
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}
