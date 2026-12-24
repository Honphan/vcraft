import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAdminNews, useDeleteNews, useTogglePublishNews } from '@/features/news/hooks'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/format'
import { NewsFormDialog } from '../components/NewsFormDialog'

export default function NewsManagePage() {
  const news = useAdminNews({ limit: 50 })
  const toggle = useTogglePublishNews()
  const remove = useDeleteNews()
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  async function handleDelete(id: string) {
    try {
      await remove.mutateAsync(id)
      setConfirmDeleteId(null)
      toast.success('Đã xoá bài tin')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <>
      <PageHeader
        title="Tin tức cộng đồng"
        description="Giá nguyên vật liệu, lịch cúp điện, chính sách hỗ trợ"
        actions={<NewsFormDialog />}
      />
      <QueryState query={news} isEmpty={(d) => d.items.length === 0} empty="Chưa có tin nào">
        {(data) => (
          <ul className="divide-y rounded-lg border bg-card">
            {data.items.map((n) => {
              const isConfirming = confirmDeleteId === n.id
              return (
                <li key={n.id} className="flex flex-wrap items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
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

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={remove.isPending}
                          onClick={() => void handleDelete(n.id)}
                        >
                          Xác nhận xoá
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={remove.isPending}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Huỷ
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Xoá bài tin ${n.title}`}
                        onClick={() => setConfirmDeleteId(n.id)}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Xoá
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </QueryState>
    </>
  )
}
