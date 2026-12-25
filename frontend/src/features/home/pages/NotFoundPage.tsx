import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/usePageTitle'

export default function NotFoundPage() {
  usePageTitle('Không tìm thấy trang')
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p aria-hidden="true" className="font-heading text-6xl font-bold text-primary">
        404
      </p>
      <h1 id="main-content" tabIndex={-1} className="mt-4 font-serif text-2xl font-semibold">
        Không tìm thấy trang bạn cần
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Đường dẫn có thể đã thay đổi hoặc nội dung không còn tồn tại.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Về trang chủ</Link>
      </Button>
    </div>
  )
}
