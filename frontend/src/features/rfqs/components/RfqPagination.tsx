import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface RfqPaginationProps {
  page: number
  totalPages: number
  total: number
  onPageChange: (page: number) => void
}

export function RfqPagination({ page, totalPages, total, onPageChange }: RfqPaginationProps) {
  if (totalPages <= 1) return null

  return (
    <nav
      aria-label="Phân trang yêu cầu báo giá"
      className="mt-8 flex items-center justify-between border-t border-border pt-6"
    >
      <p className="text-xs font-medium text-muted-foreground tabular-nums">
        Trang <strong>{page}</strong> / {totalPages} · {total} yêu cầu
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
