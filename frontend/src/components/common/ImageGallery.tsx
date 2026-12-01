import { useState } from 'react'
import { imageVariant } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ImageAsset } from '@/types/api'

/** Ảnh lớn + dải ảnh nhỏ. Dùng ảnh "medium" cho khung chính, "thumb" cho dải. */
export function ImageGallery({ images, title }: { images: ImageAsset[]; title: string }) {
  const [active, setActive] = useState(0)
  if (images.length === 0) {
    return <div className="aspect-[4/3] w-full rounded-lg bg-muted" aria-label="Chưa có ảnh" />
  }
  const current = images[Math.min(active, images.length - 1)]
  return (
    <div className="space-y-3">
      <img
        src={imageVariant(current.url, 'large')}
        alt={current.alt ?? title}
        className="aspect-[4/3] w-full rounded-lg bg-muted object-cover"
      />
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Ảnh ${i + 1}`}
              className={cn(
                'size-16 shrink-0 overflow-hidden rounded-md border-2',
                i === active ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={imageVariant(img.url, 'thumb')} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
