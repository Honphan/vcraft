import { useParams } from 'react-router-dom'
import { QueryState } from '@/components/common/QueryState'
import { formatDate } from '@/lib/format'
import { useNewsPost } from '../hooks'

export default function NewsDetailPage() {
  const { slug = '' } = useParams()
  const post = useNewsPost(slug)

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <QueryState query={post}>
        {(n) => (
          <article>
            <p className="text-sm text-muted-foreground">
              {formatDate(n.publishedAt)} · {n.author?.fullName}
            </p>
            <h1 className="mt-2 text-3xl font-bold">{n.title}</h1>
            <div className="mt-6 leading-relaxed whitespace-pre-line">{n.body}</div>
          </article>
        )}
      </QueryState>
    </div>
  )
}
