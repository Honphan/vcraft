import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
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
import { useCreateNews, useUpdateNews } from '@/features/news/hooks'
import { newsSchema, type NewsFormOutput, type NewsFormValues } from '@/features/news/schemas'
import { getErrorMessage } from '@/lib/api-client'
import type { NewsPost } from '@/types/api'

/** Dialog soạn mới hoặc chỉnh sửa tin tức cộng đồng (dành cho Ban quản lý). */
export function NewsFormDialog({ post }: { post?: NewsPost }) {
  const isEdit = Boolean(post)
  const [open, setOpen] = useState(false)
  const createNews = useCreateNews()
  const updateNews = useUpdateNews()
  const isPending = createNews.isPending || updateNews.isPending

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
    if (nextOpen) reset(getDefaults())
    setOpen(nextOpen)
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (post) {
        await updateNews.mutateAsync({ id: post.id, body: values })
        toast.success('Đã cập nhật bài tin')
      } else {
        await createNews.mutateAsync(values)
        toast.success(values.isPublished ? 'Đã đăng tin mới' : 'Đã lưu bản nháp')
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
      <DialogContent className="sm:max-w-xl">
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
