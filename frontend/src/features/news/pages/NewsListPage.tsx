import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { formatDate } from '@/lib/format'
import { useNewsList } from '../hooks'

export default function NewsListPage() {
  const news = useNewsList({ limit: 20 })

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <PageHeader title="Tin làng" description="Giá nguyên liệu, lịch cúp điện, chính sách hỗ trợ nghề" />
      <QueryState query={news} isEmpty={(d) => d.items.length === 0} empty="Chưa có tin nào">
        {(data) => (
          <ul className="space-y-6">
            {data.items.map((n) => (
              <li key={n.id}>
                <Link to={`/news/${n.slug}`} className="group block">
                  <p className="text-xs text-muted-foreground">{formatDate(n.publishedAt)}</p>
                  <h2 className="font-heading text-xl group-hover:text-primary">{n.title}</h2>
                  <p className="mt-1 line-clamp-2 text-muted-foreground">{n.body}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  )
}
