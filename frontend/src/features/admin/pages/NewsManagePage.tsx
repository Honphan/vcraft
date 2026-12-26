import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { newsCoverUrl } from '@/features/news/cover'
import { useAdminNews, useDeleteNews, useTogglePublishNews } from '@/features/news/hooks'
import { usePageParam } from '@/hooks/usePageParam'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/format'
import { NewsFormDialog } from '../components/NewsFormDialog'

export default function NewsManagePage() {
  const { page, setPage } = usePageParam()
  const news = useAdminNews({ page, limit: 20 })
  const toggle = useTogglePublishNews()
  const remove = useDeleteNews()

  return (
    <>
      <PageHeader
        title="Tin tức cộng đồng"
        description="Giá nguyên vật liệu, lịch cúp điện, chính sách hỗ trợ"
        actions={<NewsFormDialog />}
      />
      <QueryState query={news} isEmpty={(d) => d.items.length === 0} empty="Chưa có tin nào">
        {(data) => (
          <>
            <ul className="divide-y rounded-lg border bg-card">
              {data.items.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center gap-4 p-4">
                  {newsCoverUrl(n, 'thumb') && (
                    <img
                      src={newsCoverUrl(n, 'thumb')}
                      alt=""
                      loading="lazy"
                      className="aspect-[16/10] w-24 shrink-0 rounded-md border object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 basis-40">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{n.title}</p>
                      <Badge variant={n.isPublished ? 'secondary' : 'outline'}>
                        {n.isPublished ? 'Đã đăng' : 'Bản nháp'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {n.isPublished
                        ? `Đăng ngày ${formatDate(n.publishedAt)}`
                        : `Tạo ngày ${formatDate(n.createdAt)}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <NewsFormDialog post={n} />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={toggle.isPending}
                      onClick={() =>
                        toggle
                          .mutateAsync({ id: n.id, isPublished: !n.isPublished })
                          .then(() => toast.success(n.isPublished ? 'Đã gỡ bài tin' : 'Đã đăng bài tin'))
                          .catch((err) => toast.error(getErrorMessage(err)))
                      }
                    >
                      {n.isPublished ? 'Gỡ xuống' : 'Đăng'}
                    </Button>

                    <ConfirmDialog
                      trigger={
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Xoá bài tin ${n.title}`}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          Xoá
                        </Button>
                      }
                      title={`Xoá bài “${n.title}”?`}
                      description="Bài tin sẽ bị xoá hẳn. Nếu chỉ muốn ẩn, hãy chọn Gỡ xuống."
                      confirmLabel="Xác nhận xoá"
                      onConfirm={() => remove.mutateAsync(n.id).then(() => toast.success('Đã xoá bài tin'))}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onPageChange={setPage}
              label="tin tức"
              unit="bài"
            />
          </>
        )}
      </QueryState>
    </>
  )
}
