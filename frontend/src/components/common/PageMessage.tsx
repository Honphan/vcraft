import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/usePageTitle'
import { getErrorMessage, isNotFound } from '@/lib/api-client'

interface PageErrorProps {
  error: unknown
  onRetry: () => void
  /** Nội dung khi API trả 404 */
  notFoundTitle: string
  notFoundText: string
  /** Nút dẫn về trang danh sách */
  action: ReactNode
}

/** Thay toàn bộ nội dung trang chi tiết khi tải lỗi: 404 báo không tìm thấy, lỗi khác cho thử lại. */
export function PageError({ error, onRetry, notFoundTitle, notFoundText, action }: PageErrorProps) {
  const missing = isNotFound(error)
  const title = missing ? notFoundTitle : 'Chưa tải được dữ liệu'
  usePageTitle(title)
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 text-center">
      <h1 id="main-content" tabIndex={-1} className="font-serif text-2xl font-semibold">
        {title}
      </h1>
      <p role={missing ? undefined : 'alert'} className="mt-2 text-sm text-muted-foreground">
        {missing ? notFoundText : getErrorMessage(error)}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {!missing && <Button onClick={onRetry}>Thử lại</Button>}
        {action}
      </div>
    </div>
  )
}
