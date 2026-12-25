import { Skeleton } from '@/components/ui/skeleton'
import type { Rfq } from '@/types/api'
import { useReferenceImage } from '../hooks'

/** Ảnh mẫu khách gửi kèm yêu cầu. Chỉ khách, ban quản lý và xưởng được mời xem được. */
export function ReferenceImage({ rfq }: { rfq: Pick<Rfq, 'id' | 'version' | 'title' | 'referenceImageUrl'> }) {
  const image = useReferenceImage(rfq)
  if (!rfq.referenceImageUrl) return null
  if (image.isError) return <p className="text-sm text-muted-foreground">Không tải được ảnh tham khảo.</p>
  if (!image.data) return <Skeleton className="h-48 w-64" />
  return (
    <a href={image.data} target="_blank" rel="noreferrer" className="inline-block">
      <img
        src={image.data}
        alt={`Ảnh tham khảo của yêu cầu ${rfq.title}`}
        className="max-h-64 max-w-full rounded-lg border object-contain"
      />
    </a>
  )
}
