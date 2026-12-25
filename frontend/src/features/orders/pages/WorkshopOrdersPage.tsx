import { PageHeader } from '@/components/common/PageHeader'
import { OrderList } from '../components/OrderList'

export default function WorkshopOrdersPage() {
  return (
    <>
      <PageHeader
        title="Đơn bán lẻ"
        description="Xác nhận đơn mới trong 24 giờ, quá hạn đơn sẽ tự huỷ"
      />
      <OrderList scope="workshop" basePath="/artisan/orders" empty="Xưởng chưa có đơn bán lẻ nào" />
    </>
  )
}
