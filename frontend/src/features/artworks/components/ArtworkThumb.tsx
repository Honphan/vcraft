import { ImageOff } from 'lucide-react'
import { imageVariant } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Artwork } from '@/types/api'

/** Ảnh nhỏ của tranh trong giỏ hàng, ô tìm kiếm và danh sách. Chưa có ảnh thì hiện khung trống. */
export function ArtworkThumb({
  artwork,
  className,
}: {
  artwork: Pick<Artwork, 'title' | 'coverUrl' | 'images'>
  className?: string
}) {
  const src = imageVariant(artwork.coverUrl ?? artwork.images?.[0]?.url, 'thumb')
  const box = cn('shrink-0 rounded border border-frame-border bg-paper-mat', className)
  if (!src) {
    return (
      <span role="img" aria-label={`${artwork.title}: chưa có ảnh`} className={cn(box, 'flex items-center justify-center text-muted-foreground')}>
        <ImageOff className="size-4" aria-hidden="true" />
      </span>
    )
  }
  return <img src={src} alt={artwork.title} className={cn(box, 'object-contain p-0.5')} />
}
