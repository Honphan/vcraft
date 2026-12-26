import { PageHeader } from '@/components/common/PageHeader'
import { OrderList } from '../components/OrderList'

export default function WorkshopOrdersPage() {
  return (
    <>
      <PageHeader
        title="Đơn bán lẻ"
        description="Đơn trả tiền khi nhận hàng: xác nhận trong 24 giờ. Đơn chuyển khoản: xác nhận đã nhận tiền trong 72 giờ. Quá hạn đơn tự huỷ"
      />
      <OrderList scope="workshop" basePath="/artisan/orders" empty="Xưởng chưa có đơn bán lẻ nào" />
    </>
  )
}
