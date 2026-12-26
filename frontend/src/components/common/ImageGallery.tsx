import { useState } from 'react'
import { imageVariant } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ImageAsset } from '@/types/api'

/**
 * Ảnh lớn + dải ảnh nhỏ. Dùng ảnh "medium" cho khung chính, "thumb" cho dải.
 * `showCaption`: hiện mô tả ảnh, gồm cả nguồn ảnh nếu có.
 */
export function ImageGallery({
  images,
  title,
  showCaption = false,
}: {
  images: ImageAsset[]
  title: string
  showCaption?: boolean
}) {
  const [active, setActive] = useState(0)
  if (images.length === 0) {
    return (
      <div
        role="img"
        aria-label={`Chưa có ảnh cho ${title}`}
        className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground"
      >
        Chưa có ảnh trưng bày
      </div>
    )
  }
  const current = images[Math.min(active, images.length - 1)]
  return (
    <div className="space-y-3">
      <img
        src={imageVariant(current.url, 'large')}
        alt={current.alt ?? title}
        className="aspect-[4/3] w-full rounded-lg bg-muted object-cover"
      />
      {showCaption && current.alt && <p className="text-xs text-muted-foreground">{current.alt}</p>}
      {images.length > 1 && (
        <div role="group" aria-label={`Thư viện ảnh ${title}`} className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-pressed={i === active}
              aria-label={`Xem ảnh ${i + 1} của ${title}`}
              className={cn(
                'size-16 shrink-0 overflow-hidden rounded-md border-2 transition-opacity',
                i === active ? 'border-primary opacity-100' : 'border-transparent opacity-75 hover:opacity-100',
              )}
            >
              <img
                src={imageVariant(img.url, 'thumb')}
                alt={img.alt ?? `${title} — ảnh ${i + 1}`}
                loading="lazy"
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
