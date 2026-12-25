import { useSearchParams } from 'react-router-dom'

/** Số trang nằm trên URL (`?page=2`) để tải lại hoặc gửi link vẫn đúng trang. */
export function usePageParam() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1)

  function setPage(nextPage: number) {
    const next = new URLSearchParams(params)
    if (nextPage === 1) next.delete('page')
    else next.set('page', String(nextPage))
    setParams(next)
  }

  /** Đổi bộ lọc và quay về trang 1. Giá trị rỗng thì bỏ khỏi URL. */
  function setFilter(name: string, value: string | undefined) {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
  }

  return { page, setPage, params, setFilter }
}
