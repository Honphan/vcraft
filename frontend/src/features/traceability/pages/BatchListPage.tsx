import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { usePageParam } from '@/hooks/usePageParam'
import { formatDate } from '@/lib/format'
import { BatchStatus, LABELS } from '@/types/enums'
import { CreateBatchDialog } from '../components/CreateBatchDialog'
import { useMyBatches } from '../hooks'

export default function BatchListPage() {
  const { page, setPage, params, setFilter } = usePageParam()
  const status = Object.values(BatchStatus).find((s) => s === params.get('status'))
  const batches = useMyBatches({ page, limit: 20, status })

  return (
    <>
      <PageHeader
        title="Lô sản xuất"
        description="Mỗi lô có nhật ký công đoạn và một mã QR dùng chung cho mọi bức tranh trong lô"
        actions={<CreateBatchDialog />}
      />
      <select
        aria-label="Lọc theo trạng thái"
        value={status ?? ''}
        onChange={(e) => setFilter('status', e.target.value)}
        className="mb-4 h-9 rounded-md border border-input bg-background px-3 text-sm"
      >
        <option value="">Tất cả trạng thái</option>
        {Object.values(BatchStatus).map((s) => (
          <option key={s} value={s}>
            {LABELS[s]}
          </option>
        ))}
      </select>
      <QueryState
        query={batches}
        isEmpty={(d) => d.items.length === 0}
        empty={status ? 'Không có lô nào ở trạng thái này' : 'Chưa có lô sản xuất nào'}
      >
        {(data) => (
          <>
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
                  {data.items.map((b) => (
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
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onPageChange={setPage}
              label="lô sản xuất"
              unit="lô"
            />
          </>
        )}
      </QueryState>
    </>
  )
}
