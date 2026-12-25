import { PageHeader } from '@/components/common/PageHeader'
import { OrderList } from '../components/OrderList'

export default function AdminOrdersPage() {
  return (
    <>
      <PageHeader title="Đơn bán lẻ" description="Theo dõi đơn của mọi xưởng và huỷ đơn khi có sự cố" />
      <OrderList scope="admin" basePath="/admin/orders" empty="Chưa có đơn bán lẻ nào" />
    </>
  )
}
