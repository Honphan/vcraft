import { UserPlus } from 'lucide-react'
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
import { getErrorMessage } from '@/lib/api-client'
import type { Rfq } from '@/types/api'
import { useInviteWorkshops } from '../hooks'
import { WorkshopPicker } from './WorkshopPicker'

/** Ban quản lý mời thêm xưởng khi yêu cầu còn nhận báo giá. */
export function InviteWorkshopsDialog({ rfq }: { rfq: Rfq }) {
  const [open, setOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const invite = useInviteWorkshops(rfq.id)

  async function handleInvite() {
    try {
      await invite.mutateAsync({ version: rfq.version, workshopIds: selectedIds })
      toast.success(`Đã mời thêm ${selectedIds.length} xưởng`)
      setSelectedIds([])
      setOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <UserPlus className="size-4" aria-hidden="true" />
          Mời thêm xưởng
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Mời thêm xưởng báo giá</DialogTitle>
          <DialogDescription>
            {rfq.title} · {rfq.quantity.toLocaleString('vi-VN')} bản
          </DialogDescription>
        </DialogHeader>
        <WorkshopPicker
          selectedIds={selectedIds}
          invitedIds={rfq.invitations?.map((i) => i.workshopId)}
          onToggle={(id) =>
            setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
          }
        />
        <DialogFooter>
          <Button type="button" variant="outline" disabled={invite.isPending} onClick={() => setOpen(false)}>
            Quay lại
          </Button>
          <Button
            type="button"
            disabled={invite.isPending || selectedIds.length === 0}
            onClick={() => void handleInvite()}
          >
            {invite.isPending ? 'Đang gửi…' : 'Gửi lời mời'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
