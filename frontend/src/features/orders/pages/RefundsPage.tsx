import { PageHeader } from '@/components/common/PageHeader'
import { OrderList } from '../components/OrderList'

export default function RefundsPage() {
  return (
    <>
      <PageHeader
        title="Hoàn tiền"
        description="Duyệt yêu cầu hoàn tiền từ khách, chuyển sang xưởng thực hiện và xác nhận hoàn tất sau khi xưởng gửi giao dịch"
      />
      <OrderList scope="refunds" basePath="/admin/orders" empty="Không có yêu cầu hoàn tiền nào" />
    </>
  )
}
