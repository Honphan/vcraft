import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { imageVariant } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ImageAsset } from '@/types/api'

interface ImageManagerProps {
  images: ImageAsset[]
  /** Tên tác phẩm hoặc xưởng, dùng cho mô tả ảnh */
  title: string
  onRemove: (imageId: string) => Promise<unknown>
  fit?: 'cover' | 'contain'
}

/** Lưới ảnh đã tải lên, mỗi ảnh có nút xoá. Ảnh đầu tiên là ảnh bìa. */
export function ImageManager({ images, title, onRemove, fit = 'cover' }: ImageManagerProps) {
  if (images.length === 0) return <p className="text-sm text-muted-foreground">Chưa có ảnh nào.</p>
  const isContain = fit === 'contain'
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {images.map((image, i) => (
        <li
          key={image.id}
          className={cn(
            'relative overflow-hidden rounded-lg border',
            isContain ? 'bg-paper-mat' : 'bg-muted',
          )}
        >
          <img
            src={imageVariant(image.url, 'thumb')}
            alt={image.alt ?? `${title}, ảnh ${i + 1}`}
            className={cn('aspect-square w-full', isContain ? 'object-contain p-1' : 'object-cover')}
          />
          {i === 0 && (
            <span className="absolute top-2 left-2 rounded bg-background/90 px-2 py-0.5 text-xs font-medium">
              Ảnh bìa
            </span>
          )}
          <ConfirmDialog
            trigger={
              <Button
                type="button"
                size="icon-sm"
                variant="secondary"
                className="absolute right-2 bottom-2"
                aria-label={`Xoá ảnh ${i + 1}`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            }
            title="Xoá ảnh này?"
            description="Ảnh sẽ bị xoá hẳn và không khôi phục được."
            confirmLabel="Xoá ảnh"
            onConfirm={() => onRemove(image.id).then(() => toast.success('Đã xoá ảnh'))}
          />
        </li>
      ))}
    </ul>
  )
}
