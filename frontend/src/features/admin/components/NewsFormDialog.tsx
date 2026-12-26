import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ImagePicker } from '@/components/common/ImagePicker'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useCreateNews, useSaveNewsCover, useUpdateNews } from '@/features/news/hooks'
import { newsSchema, type NewsFormOutput, type NewsFormValues } from '@/features/news/schemas'
import { getErrorMessage } from '@/lib/api-client'
import { imageVariant } from '@/lib/format'
import type { NewsPost } from '@/types/api'

/** Dialog soạn mới hoặc chỉnh sửa tin tức cộng đồng (dành cho Ban quản lý). */
export function NewsFormDialog({ post }: { post?: NewsPost }) {
  const isEdit = Boolean(post)
  const [open, setOpen] = useState(false)
  const createNews = useCreateNews()
  const updateNews = useUpdateNews()
  const saveCover = useSaveNewsCover()
  const isPending = createNews.isPending || updateNews.isPending || saveCover.isPending
  const [coverFiles, setCoverFiles] = useState<File[]>([])
  const [coverRemoved, setCoverRemoved] = useState(false)
  const currentCover = coverRemoved ? null : post?.coverUrl

  const getDefaults = (): NewsFormValues => ({
    title: post?.title ?? '',
    body: post?.body ?? '',
    isPublished: post?.isPublished ?? true,
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewsFormValues, unknown, NewsFormOutput>({
    resolver: zodResolver(newsSchema),
    defaultValues: getDefaults(),
  })

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) return
    if (nextOpen) {
      reset(getDefaults())
      setCoverFiles([])
      setCoverRemoved(false)
    }
    setOpen(nextOpen)
  }

  const onSubmit = handleSubmit(async (values) => {
    const cover = coverFiles[0]
    try {
      if (post) {
        await updateNews.mutateAsync({ id: post.id, body: values })
        if (cover) await saveCover.mutateAsync({ id: post.id, file: cover })
        else if (coverRemoved && post.coverUrl) await saveCover.mutateAsync({ id: post.id, file: null })
        toast.success('Đã cập nhật bài tin')
      } else {
        const created = await createNews.mutateAsync(values)
        try {
          if (cover) await saveCover.mutateAsync({ id: created.id, file: cover })
          toast.success(values.isPublished ? 'Đã đăng tin mới' : 'Đã lưu bản nháp')
        } catch (err) {
          // Bài đã được tạo, đóng hộp thoại để không bấm lưu thành hai bài
          toast.error('Đã lưu bài tin nhưng chưa tải được ảnh bìa. Bấm Sửa để tải lại.', {
            description: getErrorMessage(err),
          })
        }
      }
      setOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  const formId = post ? `edit-news-form-${post.id}` : 'create-news-form'

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button size="sm" variant="outline">
            <Pencil className="size-3.5" aria-hidden="true" />
            Sửa
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" aria-hidden="true" />
            Soạn tin mới
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Chỉnh sửa tin tức' : 'Soạn tin tức cộng đồng'}</DialogTitle>
          <DialogDescription>
            Thông báo giá nguyên vật liệu, lịch hội làng, lịch cúp điện hoặc chính sách hỗ trợ nghệ nhân.
          </DialogDescription>
        </DialogHeader>

        <form id={formId} onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id={`${formId}-title`} label="Tiêu đề bài tin" error={errors.title?.message}>
            <Input
              id={`${formId}-title`}
              placeholder="VD: Thông báo mở hội triển lãm tranh Đông Hồ xuân 2027"
              {...register('title')}
            />
          </FormField>

          <FormField id={`${formId}-body`} label="Nội dung" error={errors.body?.message}>
            <Textarea
              id={`${formId}-body`}
              rows={7}
              placeholder="Nhập nội dung thông báo tới các hộ nghệ nhân và khách tham quan…"
              {...register('body')}
            />
          </FormField>

          <section aria-labelledby={`${formId}-cover`} className="grid gap-1.5">
            <h3 id={`${formId}-cover`} className="font-sans text-sm font-medium">
              Ảnh bìa (tùy chọn)
            </h3>
            {currentCover && coverFiles.length === 0 && (
              <div className="flex items-center gap-3">
                <img
                  src={imageVariant(currentCover, 'thumb')}
                  alt="Ảnh bìa hiện tại"
                  className="aspect-[16/10] w-32 rounded-md border object-cover"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setCoverRemoved(true)}
                >
                  Bỏ ảnh bìa
                </Button>
              </div>
            )}
            <ImagePicker
              files={coverFiles}
              onChange={setCoverFiles}
              maxFiles={1}
              disabled={isPending}
              hint="JPEG, PNG hoặc WebP, tối đa 10MB, mỗi cạnh từ 400px. Để trống thì dùng ảnh minh họa mặc định."
            />
          </section>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('isPublished')} className="accent-primary" />
            Xuất bản công khai ngay trên trang Tin tức
          </label>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
            Huỷ
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? 'Đang lưu…' : isEdit ? 'Lưu thay đổi' : 'Lưu bài tin'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
