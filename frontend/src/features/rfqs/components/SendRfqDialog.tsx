import { AlertCircle, ChevronLeft, ChevronRight, Loader2, Search, Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useWorkshops } from '@/features/workshops/hooks'
import { getErrorMessage } from '@/lib/api-client'
import type { Rfq } from '@/types/api'
import { useSendRfq } from '../hooks'

const WORKSHOPS_PAGE_SIZE = 20

/** Dialog gửi yêu cầu báo giá tới toàn bộ xưởng đã duyệt hoặc danh sách xưởng chọn lọc (có tìm kiếm & phân trang). */
export function SendRfqDialog({ rfq }: { rfq: Rfq }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'all' | 'selected'>('all')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  const workshops = useWorkshops({
    page,
    limit: WORKSHOPS_PAGE_SIZE,
    q: search.trim() || undefined,
  })
  const send = useSendRfq(rfq.id)

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setMode('all')
      setSelectedIds([])
      setPage(1)
      setSearch('')
      setActionError(null)
    }
    setOpen(nextOpen)
  }

  function toggleWorkshop(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  async function handleConfirm() {
    if (mode === 'selected' && selectedIds.length === 0) {
      const message = 'Vui lòng chọn ít nhất một xưởng để gửi lời mời'
      setActionError(message)
      toast.error(message)
      return
    }
    setActionError(null)
    try {
      await send.mutateAsync({
        version: rfq.version,
        workshopIds: mode === 'selected' ? selectedIds : undefined,
      })
      toast.success(
        mode === 'selected'
          ? `Đã gửi yêu cầu tới ${selectedIds.length} xưởng đã chọn`
          : 'Đã gửi yêu cầu tới tất cả xưởng đã duyệt',
      )
      setOpen(false)
    } catch (err) {
      const message = getErrorMessage(err)
      setActionError(message)
      toast.error(message)
    }
  }

  const workshopItems = workshops.data?.items ?? []
  const totalPages = Math.max(1, workshops.data?.meta.totalPages ?? 1)
  const totalWorkshops = workshops.data?.meta.total ?? workshopItems.length

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Send className="size-4" aria-hidden="true" />
          Gửi tới các xưởng
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Gửi lời mời báo giá</DialogTitle>
          <DialogDescription>
            {rfq.title} · {rfq.quantity.toLocaleString('vi-VN')} bản
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2 text-sm">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft/40">
              <input
                type="radio"
                name="rfq-send-mode"
                checked={mode === 'all'}
                onChange={() => setMode('all')}
                className="mt-0.5 accent-primary"
              />
              <span>
                <strong className="block font-medium">Gửi tới tất cả xưởng đã duyệt</strong>
                <span className="text-xs text-muted-foreground">
                  Hệ thống tự mời toàn bộ hộ nghệ nhân đủ điều kiện để nhận nhiều báo giá cạnh tranh.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft/40">
              <input
                type="radio"
                name="rfq-send-mode"
                checked={mode === 'selected'}
                onChange={() => setMode('selected')}
                className="mt-0.5 accent-primary"
              />
              <span>
                <strong className="block font-medium">Chọn xưởng cụ thể</strong>
                <span className="text-xs text-muted-foreground">
                  Chỉ mời các xưởng bạn muốn hợp tác cho đơn hàng này.
                </span>
              </span>
            </label>
          </div>

          {mode === 'selected' && (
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
                        checked={selectedIds.includes(w.id)}
                        onChange={() => toggleWorkshop(w.id)}
                        className="mt-0.5 accent-primary"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{w.name}</span>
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
          )}
        </div>

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={send.isPending}
          >
            Huỷ
          </Button>
          <Button
            type="button"
            disabled={send.isPending || (mode === 'selected' && selectedIds.length === 0)}
            aria-busy={send.isPending}
            onClick={() => void handleConfirm()}
          >
            {send.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {send.isPending ? 'Đang gửi…' : 'Xác nhận gửi'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
