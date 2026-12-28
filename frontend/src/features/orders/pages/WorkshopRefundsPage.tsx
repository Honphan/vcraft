import { PageHeader } from '@/components/common/PageHeader'
import { OrderList } from '../components/OrderList'

export default function WorkshopRefundsPage() {
  return (
    <>
      <PageHeader
        title="Hoàn tiền"
        description="Các yêu cầu hoàn tiền Ban quản lý đã chấp nhận và chuyển xuống xưởng. Thực hiện chuyển khoản trả khách rồi gửi mã giao dịch lên Ban quản lý duyệt"
      />
      <OrderList
        scope="workshopRefunds"
        basePath="/artisan/orders"
        empty="Xưởng không có yêu cầu hoàn tiền nào đang chờ xử lý"
      />
    </>
  )
}
