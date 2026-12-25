import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PaginationProps {
  page: number
  totalPages: number
  total: number
  onPageChange: (page: number) => void
  /** Tên danh sách cho trình đọc màn hình, ví dụ "đơn hàng" */
  label: string
  /** Đơn vị đếm, ví dụ "đơn" */
  unit: string
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
  label,
  unit,
}: PaginationProps) {
  if (totalPages <= 1) return null

  return (
    <nav
      aria-label={`Phân trang ${label}`}
      className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6"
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
