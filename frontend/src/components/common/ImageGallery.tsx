import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useEffect, useState } from 'react'
import { imageVariant } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ImageAsset } from '@/types/api'

/**
 * Ảnh lớn + dải ảnh nhỏ. Dùng ảnh "large" cho khung chính, "thumb" cho dải.
 * - `fit`: `'cover'` cho ảnh không gian xưởng; `'contain'` cho tranh để hiển thị trọn vẹn không bị cắt mép.
 * - `expandable`: bật hộp thoại phóng to xem toàn bộ ảnh khi bấm vào khung chính.
 * - `showCaption`: hiện mô tả ảnh, gồm cả nguồn ảnh nếu có.
 */
export function ImageGallery({
  images,
  title,
  showCaption = false,
  fit = 'cover',
  expandable = false,
}: {
  images: ImageAsset[]
  title: string
  showCaption?: boolean
  fit?: 'cover' | 'contain'
  expandable?: boolean
}) {
  const [active, setActive] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [zoomed, setZoomed] = useState(false)

  const total = images.length
  const safeIndex = total > 0 ? Math.min(active, total - 1) : 0
  const isContain = fit === 'contain'

  useEffect(() => {
    if (!lightboxOpen || total <= 1) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        setActive((prev) => (prev + 1) % total)
        setZoomed(false)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setActive((prev) => (prev - 1 + total) % total)
        setZoomed(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxOpen, total])

  if (total === 0) {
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

  const current = images[safeIndex]
  const currentAlt = current.alt ?? title
  const largeSrc = imageVariant(current.url, 'large')

  const handleOpenLightbox = () => {
    setZoomed(false)
    setLightboxOpen(true)
  }

  const handleLightboxOpenChange = (open: boolean) => {
    setLightboxOpen(open)
    if (!open) setZoomed(false)
  }

  const goPrev = () => {
    setActive((prev) => (prev - 1 + total) % total)
    setZoomed(false)
  }

  const goNext = () => {
    setActive((prev) => (prev + 1) % total)
    setZoomed(false)
  }

  const mainImage = (
    <img
      src={largeSrc}
      alt={currentAlt}
      className={cn(
        isContain
          ? 'max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]'
          : 'size-full object-cover',
      )}
    />
  )

  return (
    <div className="space-y-3">
      {expandable ? (
        <button
          type="button"
          onClick={handleOpenLightbox}
          aria-label={`Xem toàn bộ ảnh ${currentAlt}`}
          className={cn(
            'group relative flex aspect-[4/3] w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-lg focus-visible:outline-offset-2',
            isContain ? 'bg-paper-mat p-2 sm:p-3' : 'bg-muted',
          )}
        >
          {mainImage}
          <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-frame-border/90 bg-card/92 px-3 py-1 text-xs font-medium text-ink-warm shadow-sm backdrop-blur-xs transition-colors group-hover:border-primary group-hover:text-primary">
            <Maximize2 className="size-3.5" aria-hidden="true" />
            Xem toàn bộ tranh
          </span>
        </button>
      ) : (
        <div
          className={cn(
            'flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg',
            isContain ? 'bg-paper-mat p-2 sm:p-3' : 'bg-muted',
          )}
        >
          {mainImage}
        </div>
      )}

      {showCaption && current.alt && <p className="text-xs text-muted-foreground">{current.alt}</p>}

      {total > 1 && (
        <div role="group" aria-label={`Thư viện ảnh ${title}`} className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-pressed={i === safeIndex}
              aria-label={`Xem ảnh ${i + 1} của ${title}`}
              className={cn(
                'size-16 shrink-0 overflow-hidden rounded-md border-2 transition-opacity',
                isContain ? 'bg-paper-mat p-0.5' : 'bg-muted',
                i === safeIndex
                  ? 'border-primary opacity-100'
                  : 'border-transparent opacity-75 hover:opacity-100',
              )}
            >
              <img
                src={imageVariant(img.url, 'thumb')}
                alt={img.alt ?? `${title} — ảnh ${i + 1}`}
                loading="lazy"
                className={cn('size-full', isContain ? 'object-contain' : 'object-cover')}
              />
            </button>
          ))}
        </div>
      )}

      {expandable && (
        <DialogPrimitive.Root open={lightboxOpen} onOpenChange={handleLightboxOpenChange}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-[1100] bg-black/88 backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
            <DialogPrimitive.Content
              aria-describedby={current.alt ? 'lightbox-image-caption' : undefined}
              className="fixed inset-0 z-[1101] flex flex-col outline-none"
            >
              {/* Thanh tiêu đề & công cụ phóng to / đóng */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-black/55 px-4 py-3 text-white sm:px-6">
                <div className="min-w-0 flex-1">
                  <DialogPrimitive.Title className="truncate font-serif text-base font-semibold text-white sm:text-lg">
                    {title}
                  </DialogPrimitive.Title>
                  {total > 1 && (
                    <p className="text-xs text-white/70 tabular-nums">
                      Ảnh {safeIndex + 1} / {total}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    aria-pressed={zoomed}
                    aria-label={zoomed ? 'Thu ảnh vừa khung màn hình' : 'Phóng to chi tiết tranh'}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20 cursor-pointer"
                  >
                    {zoomed ? (
                      <>
                        <ZoomOut className="size-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Thu vừa khung</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="size-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Phóng to</span>
                      </>
                    )}
                  </button>

                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      aria-label="Đóng xem toàn bộ tranh"
                      className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </DialogPrimitive.Close>
                </div>
              </div>

              {/* Khu vực hiển thị trọn vẹn bức tranh */}
              <div
                className={cn(
                  'relative flex flex-1 min-h-0',
                  zoomed ? 'overflow-auto p-4 sm:p-8' : 'items-center justify-center overflow-hidden p-4 sm:p-8',
                )}
                onClick={(e) => {
                  if (e.target === e.currentTarget) handleLightboxOpenChange(false)
                }}
              >
                {total > 1 && !zoomed && (
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Ảnh trước"
                    className="absolute left-3 z-10 flex size-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition-colors hover:bg-black/80 sm:left-6 cursor-pointer"
                  >
                    <ChevronLeft className="size-5" aria-hidden="true" />
                  </button>
                )}

                <img
                  src={largeSrc}
                  alt={currentAlt}
                  onClick={() => setZoomed((z) => !z)}
                  className={cn(
                    'rounded-md shadow-2xl select-none',
                    zoomed
                      ? 'm-auto max-w-none cursor-zoom-out'
                      : 'max-h-full max-w-full cursor-zoom-in object-contain',
                  )}
                  style={zoomed ? { width: 'min(1400px, 160vw)', height: 'auto' } : undefined}
                />

                {total > 1 && !zoomed && (
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Ảnh tiếp theo"
                    className="absolute right-3 z-10 flex size-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition-colors hover:bg-black/80 sm:right-6 cursor-pointer"
                  >
                    <ChevronRight className="size-5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Chú thích hoặc dải chọn ảnh dưới cùng */}
              {(current.alt || total > 1) && (
                <div className="flex flex-col items-center gap-2.5 border-t border-white/10 bg-black/55 px-4 py-3 text-center">
                  {current.alt && (
                    <DialogPrimitive.Description
                      id="lightbox-image-caption"
                      className="max-w-3xl text-xs text-white/80 sm:text-sm"
                    >
                      {current.alt}
                    </DialogPrimitive.Description>
                  )}
                  {total > 1 && (
                    <div className="flex max-w-full gap-2 overflow-x-auto pb-0.5">
                      {images.map((img, i) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => {
                            setActive(i)
                            setZoomed(false)
                          }}
                          aria-pressed={i === safeIndex}
                          aria-label={`Chọn ảnh ${i + 1} trong chế độ toàn màn hình`}
                          className={cn(
                            'size-12 shrink-0 overflow-hidden rounded border-2 bg-black/40 p-0.5 transition-opacity cursor-pointer',
                            i === safeIndex
                              ? 'border-hoe opacity-100'
                              : 'border-white/20 opacity-65 hover:opacity-100',
                          )}
                        >
                          <img
                            src={imageVariant(img.url, 'thumb')}
                            alt={img.alt ?? `${title} — ảnh ${i + 1}`}
                            className="size-full object-contain"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
    </div>
  )
}
