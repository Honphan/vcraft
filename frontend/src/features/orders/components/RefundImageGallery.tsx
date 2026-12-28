import { ExternalLink, Maximize2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import type { OrderRefundImage } from '@/types/api'
import { useRefundImage } from '../hooks'

function RefundImageThumb({
  orderId,
  refundId,
  image,
  label,
  index,
}: {
  orderId: string
  refundId: string
  image: OrderRefundImage
  label: string
  index: number
}) {
  const [open, setOpen] = useState(false)
  const query = useRefundImage(orderId, refundId, image.id)
  const alt = `${label} ${index + 1}`

  if (query.isError) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-md border bg-muted/40 p-2 text-center text-xs text-muted-foreground">
        Không tải được ảnh
      </div>
    )
  }

  if (!query.data) {
    return <Skeleton className="aspect-square w-full rounded-md" />
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Xem phóng to ${alt}`}
        className="group relative aspect-square w-full overflow-hidden rounded-md border border-frame-border bg-paper-mat p-1 transition-colors hover:border-primary cursor-pointer"
      >
        <img src={query.data} alt={alt} className="size-full object-contain" />
        <span className="absolute right-1 bottom-1 flex size-6 items-center justify-center rounded-full bg-background/85 text-foreground opacity-80 shadow-xs transition-opacity group-hover:opacity-100">
          <Maximize2 className="size-3.5" aria-hidden="true" />
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{alt}</DialogTitle>
            <DialogDescription>Ảnh đính kèm trong hồ sơ hoàn tiền (chỉ hiển thị với các bên liên quan).</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center rounded-lg border border-frame-border bg-paper-mat p-2">
            <img src={query.data} alt={alt} className="max-h-[68vh] w-auto max-w-full object-contain" />
          </div>
          <div className="flex justify-end">
            <Button asChild size="sm" variant="outline">
              <a href={query.data} target="_blank" rel="noreferrer">
                <ExternalLink className="size-3.5" aria-hidden="true" />
                Mở tab mới
              </a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Hiển thị danh sách ảnh minh chứng / biên lai hoàn tiền riêng tư (bấm để phóng to). */
export function RefundImageGallery({
  orderId,
  refundId,
  images,
  title,
}: {
  orderId: string
  refundId: string
  images: OrderRefundImage[]
  title: string
}) {
  if (images.length === 0) return null
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">
        {title} ({images.length})
      </p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {images.map((img, i) => (
          <li key={img.id}>
            <RefundImageThumb orderId={orderId} refundId={refundId} image={img} label={title} index={i} />
          </li>
        ))}
      </ul>
    </div>
  )
}
