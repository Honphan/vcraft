import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { OrderList } from '../components/OrderList'

export default function MyOrdersPage() {
  return (
    <>
      <PageHeader
        title="Đơn hàng của tôi"
        description="Tranh mua lẻ, mỗi xưởng một đơn"
        actions={
          <Button asChild variant="outline">
            <Link to="/artworks">Xem tranh</Link>
          </Button>
        }
      />
      <OrderList scope="mine" basePath="/buyer/orders" empty="Bạn chưa có đơn hàng nào" />
    </>
  )
}
