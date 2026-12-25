import { useId, useState, type ReactNode } from 'react'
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
import { Textarea } from '@/components/ui/textarea'
import { getErrorMessage } from '@/lib/api-client'

interface ConfirmDialogProps {
  /** Nút mở hộp thoại */
  trigger: ReactNode
  title: string
  description: ReactNode
  confirmLabel: string
  destructive?: boolean
  /** Hiện ô nhập lý do. `required` thì phải nhập mới bấm được. */
  reason?: { label: string; required?: boolean; maxLength?: number }
  /** Lỗi được báo bằng toast và hộp thoại giữ nguyên để thử lại. */
  onConfirm: (reason: string) => Promise<unknown>
}

/** Hỏi lại trước các thao tác khó hoàn tác: huỷ, khoá, xoá, từ chối. */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  destructive = true,
  reason,
  onConfirm,
}: ConfirmDialogProps) {
  const reasonId = useId()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)

  async function handleConfirm() {
    setPending(true)
    try {
      await onConfirm(text.trim())
      setOpen(false)
      setText('')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {reason && (
          <div className="grid gap-1.5">
            <label htmlFor={reasonId} className="text-sm font-medium">
              {reason.label}
            </label>
            <Textarea
              id={reasonId}
              rows={3}
              maxLength={reason.maxLength ?? 500}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
            Quay lại
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            disabled={pending || (reason?.required && !text.trim())}
            onClick={() => void handleConfirm()}
          >
            {pending ? 'Đang xử lý…' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
