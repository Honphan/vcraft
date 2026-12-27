import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ImagePicker } from '@/components/common/ImagePicker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useMyWorkshop } from '@/features/workshops/hooks'
import { getErrorMessage } from '@/lib/api-client'
import type { Artwork } from '@/types/api'
import { ArtworkStatus, LABELS, WorkshopApproval } from '@/types/enums'
import { useCreateArtwork, useUpdateArtwork, useUploadArtworkImages } from '../hooks'
import { artworkSchema, type ArtworkFormValues, type ArtworkInput } from '../schemas'
import { ARTWORK_THEMES } from '../themes'

/** Form thông tin tác phẩm. Không truyền `artwork` thì tạo mới. */
export function ArtworkForm({ artwork }: { artwork?: Artwork }) {
  const navigate = useNavigate()
  const workshop = useMyWorkshop()
  const create = useCreateArtwork()
  const update = useUpdateArtwork(artwork?.id ?? '')
  const upload = useUploadArtworkImages()
  const [files, setFiles] = useState<File[]>([])
  const canSell = workshop.data?.approvalStatus === WorkshopApproval.APPROVED || Boolean(artwork?.saleEnabled)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ArtworkFormValues, unknown, ArtworkInput>({
    resolver: zodResolver(artworkSchema),
    defaultValues: {
      title: artwork?.title ?? '',
      theme: artwork?.theme ?? '',
      story: artwork?.story ?? '',
      paperType: artwork ? (artwork.paperType ?? '') : 'Giấy dó quét điệp',
      technique: artwork?.technique ?? '',
      displayPrice: artwork?.displayPrice ?? '',
      saleEnabled: artwork?.saleEnabled ?? false,
      status: artwork?.status ?? ArtworkStatus.DRAFT,
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (artwork) {
        await update.mutateAsync(values)
        toast.success('Đã lưu tác phẩm')
      } else {
        const created = await create.mutateAsync(values)
        try {
          if (files.length > 0) await upload.mutateAsync({ id: created.id, files })
          toast.success('Đã thêm tác phẩm. Bạn có thể nhập tồn kho.')
        } catch (err) {
          // Tác phẩm đã được tạo, vẫn sang trang sửa để không bấm lưu thành hai bản
          toast.error('Đã thêm tác phẩm nhưng chưa tải được ảnh. Hãy tải lại ở trang này.', {
            description: getErrorMessage(err),
          })
        }
        navigate(`/artisan/artworks/${created.id}/edit`, { replace: true })
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="grid max-w-2xl content-start gap-4" noValidate>
      <FormField id="title" label="Tên tranh" error={errors.title?.message}>
        <Input id="title" {...register('title')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="theme" label="Chủ đề" error={errors.theme?.message}>
          <Input id="theme" list="themes" {...register('theme')} />
          <datalist id="themes">
            {ARTWORK_THEMES.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </FormField>
        <FormField id="displayPrice" label="Giá mỗi bản (VND)" error={errors.displayPrice?.message}>
          <Input id="displayPrice" type="number" inputMode="numeric" min={0} {...register('displayPrice')} />
        </FormField>
        <FormField id="paperType" label="Loại giấy" error={errors.paperType?.message}>
          <Input id="paperType" {...register('paperType')} />
        </FormField>
        <FormField id="technique" label="Kỹ thuật" error={errors.technique?.message}>
          <Input id="technique" {...register('technique')} />
        </FormField>
      </div>
      <FormField id="story" label="Câu chuyện tác phẩm" error={errors.story?.message}>
        <Textarea id="story" rows={6} {...register('story')} />
      </FormField>
      {!artwork && (
        <section aria-labelledby="new-images-heading" className="grid gap-1.5">
          <h2 id="new-images-heading" className="font-sans text-sm font-medium">
            Ảnh tác phẩm
          </h2>
          <ImagePicker
            files={files}
            onChange={setFiles}
            maxFiles={10}
            fit="contain"
            disabled={isSubmitting}
            hint="JPEG, PNG hoặc WebP, tối đa 10MB, mỗi cạnh từ 400px. Ảnh đầu tiên là ảnh bìa."
          />
        </section>
      )}
      <FormField
        id="status"
        label="Trạng thái"
        error={errors.status?.message}
        hint="Khách chỉ thấy tác phẩm đang trưng bày. Lưu trữ để ẩn tranh mà vẫn giữ đơn và lô cũ."
      >
        <select
          id="status"
          {...register('status')}
          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm sm:w-56"
        >
          {Object.values(ArtworkStatus).map((s) => (
            <option key={s} value={s}>
              {LABELS[s]}
            </option>
          ))}
        </select>
      </FormField>
      <div className="grid gap-1">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={!canSell} className="accent-primary" {...register('saleEnabled')} />
          Mở bán lẻ
        </label>
        <p className="text-xs text-muted-foreground">
          {canSell
            ? 'Khách đặt mua trực tiếp khi còn hàng. Tắt thì chỉ nhận đặt sỉ qua báo giá.'
            : 'Bật được sau khi ban quản lý duyệt xưởng.'}
        </p>
      </div>
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Đang lưu…' : artwork ? 'Lưu thay đổi' : 'Lưu tác phẩm'}
        </Button>
      </div>
    </form>
  )
}
