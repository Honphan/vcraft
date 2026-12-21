import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getErrorMessage } from '@/lib/api-client'
import { useCreateArtwork } from '../hooks'
import { artworkSchema, type ArtworkFormValues, type ArtworkInput } from '../schemas'

/** Gợi ý chủ đề tranh Đông Hồ — dùng cho datalist (tự gợi ý khi gõ) */
const THEMES = ['Chúc tụng', 'Sinh hoạt', 'Lịch sử', 'Thờ', 'Truyện', 'Phong cảnh']

export default function ArtworkFormPage() {
  const navigate = useNavigate()
  const create = useCreateArtwork()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ArtworkFormValues, unknown, ArtworkInput>({
    resolver: zodResolver(artworkSchema),
    defaultValues: { paperType: 'Giấy dó quét điệp', status: 'DRAFT', saleEnabled: false },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await create.mutateAsync(values)
      toast.success('Đã thêm tác phẩm')
      navigate('/artisan/artworks')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <>
      <PageHeader title="Thêm tác phẩm" description="Ảnh tác phẩm được tải lên sau khi tạo" />
      <form onSubmit={onSubmit} className="grid max-w-2xl gap-4" noValidate>
        <FormField id="title" label="Tên tranh" error={errors.title?.message}>
          <Input id="title" {...register('title')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="theme" label="Chủ đề" error={errors.theme?.message}>
            <Input id="theme" list="themes" {...register('theme')} />
            <datalist id="themes">
              {THEMES.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </FormField>
          <FormField
            id="displayPrice"
            label="Giá trưng bày (VND)"
            error={errors.displayPrice?.message}
          >
            <Input
              id="displayPrice"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              {...register('displayPrice')}
            />
          </FormField>
          <FormField id="paperType" label="Loại giấy" error={errors.paperType?.message}>
            <Input id="paperType" {...register('paperType')} />
          </FormField>
          <FormField id="technique" label="Kỹ thuật" error={errors.technique?.message}>
            <Input id="technique" {...register('technique')} />
          </FormField>
        </div>
        <FormField id="story" label="Câu chuyện tác phẩm" error={errors.story?.message}>
          <Textarea id="story" rows={5} {...register('story')} />
        </FormField>
        <FormField id="status" label="Trạng thái" error={errors.status?.message}>
          <select
            id="status"
            {...register('status')}
            className="h-8 w-48 rounded-md border bg-transparent px-2 text-sm"
          >
            <option value="DRAFT">Nháp</option>
            <option value="PUBLISHED">Trưng bày ngay</option>
          </select>
        </FormField>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('saleEnabled')} className="accent-primary" />
          Bật bán trực tiếp (cần giá lớn hơn 0)
        </label>
        <p className="text-xs text-muted-foreground">
          Tác phẩm mới có tồn kho bằng 0. Nhập thêm tồn kho tại trang quản lý sau khi tạo.
        </p>
        <div>
          <Button type="submit" disabled={create.isPending}>
            Lưu tác phẩm
          </Button>
        </div>
      </form>
    </>
  )
}
