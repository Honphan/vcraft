import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { usePageParam } from '@/hooks/usePageParam'
import { RfqList } from '../components/RfqList'
import { useMyRfqs } from '../hooks'

const PAGE_SIZE = 20

export default function MyRfqsPage() {
  const { page, setPage } = usePageParam()
  const rfqs = useMyRfqs({ page, limit: PAGE_SIZE })

  return (
    <>
      <PageHeader
        title="Yêu cầu báo giá của tôi"
        description="Đặt hàng số lượng lớn, các xưởng trong làng sẽ chào giá"
        actions={
          <Button asChild>
            <Link to="/buyer/rfqs/new">Tạo yêu cầu</Link>
          </Button>
        }
      />
      <RfqList query={rfqs} basePath="/buyer/rfqs" empty="Bạn chưa tạo yêu cầu báo giá nào" onPageChange={setPage} />
    </>
  )
}
