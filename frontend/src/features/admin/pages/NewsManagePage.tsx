import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { useAdminNews, useTogglePublishNews } from '@/features/news/hooks'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/format'

export default function NewsManagePage() {
  const news = useAdminNews({ limit: 50 })
  const toggle = useTogglePublishNews()

  return (
    <>
      <PageHeader title="Tin tức cộng đồng" description="Giá nguyên vật liệu, lịch cúp điện, chính sách hỗ trợ" />
      {/* TODO: form soạn tin (useCreateNews) */}
      <QueryState query={news} isEmpty={(d) => d.items.length === 0} empty="Chưa có tin nào">
        {(data) => (
          <ul className="divide-y rounded-lg border">
            {data.items.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {n.isPublished ? `Đăng ngày ${formatDate(n.publishedAt)}` : 'Bản nháp'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={toggle.isPending}
                  onClick={() =>
                    toggle
                      .mutateAsync({ id: n.id, isPublished: !n.isPublished })
                      .catch((err) => toast.error(getErrorMessage(err)))
                  }
                >
                  {n.isPublished ? 'Gỡ xuống' : 'Đăng'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </>
  )
}
