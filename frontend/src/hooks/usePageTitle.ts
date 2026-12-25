import { useEffect } from 'react'

const SITE_NAME = 'Làng Tranh Đông Hồ'

/** Đặt tiêu đề tab trình duyệt. Bỏ trống khi dữ liệu trang chưa tải xong. */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : SITE_NAME
  }, [title])
}
