import { AlertCircle, Loader2, Send } from 'lucide-react'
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
import { useWorkshops } from '@/features/workshops/hooks'
import { getErrorMessage } from '@/lib/api-client'
import type { Rfq } from '@/types/api'
import { useSendRfq } from '../hooks'

/** Dialog gửi yêu cầu báo giá tới toàn bộ xưởng đã duyệt hoặc danh sách xưởng chọn lọc. */
export function SendRfqDialog({ rfq }: { rfq: Rfq }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'all' | 'selected'>('all')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [actionError, setActionError] = useState<string | null>(null)

  const workshops = useWorkshops({ limit: 50 })
  const send = useSendRfq(rfq.id)

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setMode('all')
      setSelectedIds([])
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
            <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border bg-card p-3">
              {workshops.isLoading ? (
                <p className="text-sm text-muted-foreground">Đang tải danh sách xưởng…</p>
              ) : workshopItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có xưởng nào được duyệt.</p>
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
