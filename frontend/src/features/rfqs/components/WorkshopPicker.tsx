import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useWorkshops } from '@/features/workshops/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'

const PAGE_SIZE = 20

interface WorkshopPickerProps {
  selectedIds: string[]
  onToggle: (workshopId: string) => void
  /** Xưởng đã mời trước đó, chỉ hiển thị chứ không chọn lại được */
  invitedIds?: string[]
}

/** Danh sách xưởng đã duyệt để chọn, có tìm kiếm và phân trang. */
export function WorkshopPicker({ selectedIds, onToggle, invitedIds }: WorkshopPickerProps) {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim(), 300)
  const workshops = useWorkshops({ page, limit: PAGE_SIZE, q: q || undefined })
  const workshopItems = workshops.data?.items ?? []
  const totalPages = Math.max(1, workshops.data?.meta.totalPages ?? 1)
  const totalWorkshops = workshops.data?.meta.total ?? workshopItems.length

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Tìm tên xưởng…"
            aria-label="Tìm xưởng để mời báo giá"
            className="h-8 pl-8 text-sm"
          />
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          Đã chọn <strong className="text-foreground">{selectedIds.length}</strong> xưởng
        </span>
      </div>

      <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border bg-card p-3">
        {workshops.isLoading ? (
          <p className="text-sm text-muted-foreground">Đang tải danh sách xưởng…</p>
        ) : workshopItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {search.trim()
              ? 'Không tìm thấy xưởng phù hợp.'
              : 'Chưa có xưởng nào được duyệt.'}
          </p>
        ) : (
          workshopItems.map((w) => (
            <label
              key={w.id}
              className="flex cursor-pointer items-start gap-2.5 rounded-md p-2 text-sm hover:bg-muted/50"
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(w.id) || invitedIds?.includes(w.id)}
                onChange={() => onToggle(w.id)}
                disabled={invitedIds?.includes(w.id)}
                className="mt-0.5 accent-primary"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {w.name}
                      {invitedIds?.includes(w.id) && (
                        <span className="font-normal text-muted-foreground"> (đã mời)</span>
                      )}
                </span>
                {w.address && (
                  <span className="block text-xs text-muted-foreground">{w.address}</span>
                )}
              </span>
            </label>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Trang <strong className="text-foreground">{page}</strong> / {totalPages} ·{' '}
            {totalWorkshops} xưởng
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={page <= 1 || workshops.isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
              Trước
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={page >= totalPages || workshops.isFetching}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Sau
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
