import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/format'
import { CreateBatchDialog } from '../components/CreateBatchDialog'
import { useMyBatches } from '../hooks'

export default function BatchListPage() {
  const batches = useMyBatches()

  return (
    <>
      <PageHeader
        title="Lô sản xuất"
        description="Mỗi lô có nhật ký công đoạn và một mã QR dùng chung cho mọi bức tranh trong lô"
        actions={<CreateBatchDialog />}
      />
      <QueryState query={batches} isEmpty={(d) => d.length === 0} empty="Chưa có lô sản xuất nào">
        {(items) => (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="p-3">Mã lô</th>
                  <th className="p-3">Tác phẩm</th>
                  <th className="p-3">Số lượng</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3">Hiển thị QR</th>
                  <th className="p-3">Ngày tạo / bắt đầu</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((b) => (
                  <tr key={b.id} className="hover:bg-muted/30">
                    <td className="p-3 font-mono">
                      <Link to={`/artisan/batches/${b.id}`} className="text-primary hover:underline">
                        {b.batchCode}
                      </Link>
                    </td>
                    <td className="p-3">{b.artwork?.title}</td>
                    <td className="p-3 tabular-nums">{b.quantity.toLocaleString('vi-VN')}</td>
                    <td className="p-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="p-3">
                      <Badge variant={b.publicVisible ? 'secondary' : 'outline'}>
                        {b.publicVisible ? 'Công khai' : 'Đang ẩn'}
                      </Badge>
                    </td>
                    <td className="p-3">{formatDate(b.startedAt ?? b.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </>
  )
}
