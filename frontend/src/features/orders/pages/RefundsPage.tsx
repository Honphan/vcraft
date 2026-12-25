import { PageHeader } from '@/components/common/PageHeader'
import { OrderList } from '../components/OrderList'

export default function RefundsPage() {
  return (
    <>
      <PageHeader title="Hoàn tiền" description="Các đơn khách hoặc ban quản lý yêu cầu hoàn tiền, chờ xử lý" />
      <OrderList scope="refunds" basePath="/admin/orders" empty="Không có yêu cầu hoàn tiền nào" />
    </>
  )
}
