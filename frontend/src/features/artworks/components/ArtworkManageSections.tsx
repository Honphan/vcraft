import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { ImageManager } from '@/components/common/ImageManager'
import { ImageUploader } from '@/components/common/ImageUploader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import type { Artwork } from '@/types/api'
import {
  useAdjustInventory,
  useDeleteArtwork,
  useRemoveArtworkImage,
  useUploadArtworkImages,
} from '../hooks'

export function InventorySection({ artwork }: { artwork: Artwork }) {
  const adjust = useAdjustInventory(artwork.id)
  const [amount, setAmount] = useState('')
  const quantity = /^[1-9]\d{0,8}$/.test(amount.trim()) ? Number(amount) : null

  async function change(delta: number) {
    try {
      const updated = await adjust.mutateAsync(delta)
      setAmount('')
      toast.success(`Tồn kho còn ${updated.stockQuantity.toLocaleString('vi-VN')} bản`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <section aria-labelledby="inventory-heading" className="space-y-3 rounded-lg border p-4">
      <h2 id="inventory-heading" className="font-semibold">
        Tồn kho bán lẻ
      </h2>
      <p className="text-sm">
        Đang có <strong className="tabular-nums">{artwork.stockQuantity.toLocaleString('vi-VN')}</strong> bản
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          aria-label="Số bản nhập thêm hoặc giảm bớt"
          placeholder="Số bản"
          className="w-28"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <Button
          type="button"
          size="sm"
          disabled={!quantity || adjust.isPending}
          onClick={() => quantity && void change(quantity)}
        >
          Nhập thêm
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!quantity || quantity > artwork.stockQuantity || adjust.isPending}
          onClick={() => quantity && void change(-quantity)}
        >
          Giảm bớt
        </Button>
      </div>
    </section>
  )
}

export function ArtworkImagesSection({ artwork }: { artwork: Artwork }) {
  const upload = useUploadArtworkImages()
  const remove = useRemoveArtworkImage(artwork.id)
  return (
    <section aria-labelledby="images-heading" className="space-y-3">
      <h2 id="images-heading" className="font-semibold">
        Ảnh tác phẩm
      </h2>
      <ImageManager
        images={artwork.images ?? []}
        title={artwork.title}
        fit="contain"
        onRemove={(id) => remove.mutateAsync(id)}
      />
      <ImageUploader
        fit="contain"
        isUploading={upload.isPending}
        onUpload={async (files) => {
          try {
            await upload.mutateAsync({ id: artwork.id, files })
            toast.success(`Đã tải lên ${files.length} ảnh`)
          } catch (err) {
            toast.error(getErrorMessage(err))
            throw err
          }
        }}
      />
    </section>
  )
}

/** Tác phẩm đã có đơn hoặc lô thì chỉ lưu trữ được, không xoá. */
export function DeleteArtworkButton({ artwork }: { artwork: Artwork }) {
  const navigate = useNavigate()
  const remove = useDeleteArtwork(artwork.id)
  const inUse = (artwork._count?.batches ?? 0) + (artwork._count?.orderItems ?? 0) > 0
  if (inUse) {
    return (
      <p className="text-sm text-muted-foreground">
        Tác phẩm đã có lô sản xuất hoặc đơn hàng nên không xoá được. Hãy chuyển sang trạng thái Lưu trữ để ẩn.
      </p>
    )
  }
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="destructive" size="sm">
          <Trash2 aria-hidden="true" />
          Xoá tác phẩm
        </Button>
      }
      title={`Xoá “${artwork.title}”?`}
      description="Thông tin và ảnh của tác phẩm sẽ bị xoá hẳn, không khôi phục được."
      confirmLabel="Xoá tác phẩm"
      onConfirm={async () => {
        await remove.mutateAsync()
        toast.success('Đã xoá tác phẩm')
        navigate('/artisan/artworks', { replace: true })
      }}
    />
  )
}
