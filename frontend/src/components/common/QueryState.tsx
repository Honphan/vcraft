import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { getErrorMessage } from '@/lib/api-client'

interface QueryStateProps<T> {
  query: UseQueryResult<T>
  /** Trả về true khi dữ liệu rỗng → hiển thị `empty` */
  isEmpty?: (data: T) => boolean
  empty?: ReactNode
  children: (data: T) => ReactNode
}

/** Gói 3 trạng thái loading / lỗi / rỗng của react-query để trang khỏi lặp code. */
export function QueryState<T>({ query, isEmpty, empty, children }: QueryStateProps<T>) {
  if (query.isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    )
  }
  if (query.isError) {
    return (
      <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-destructive">
        {getErrorMessage(query.error)}
      </p>
    )
  }
  if (isEmpty?.(query.data)) {
    return <EmptyState>{empty ?? 'Chưa có dữ liệu'}</EmptyState>
  }
  return <>{children(query.data)}</>
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">{children}</div>
  )
}
