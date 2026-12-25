import { useState } from 'react'
import { PageHeader } from '@/components/common/PageHeader'
import { Input } from '@/components/ui/input'
import { RfqList } from '@/features/rfqs/components/RfqList'
import { useAdminRfqs } from '@/features/rfqs/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePageParam } from '@/hooks/usePageParam'
import { LABELS, RfqStatus } from '@/types/enums'

export default function AdminRfqsPage() {
  const { page, setPage, params, setFilter } = usePageParam()
  const [q, setQ] = useState('')
  const search = useDebouncedValue(q.trim(), 300)
  const status = Object.values(RfqStatus).find((s) => s === params.get('status'))
  const rfqs = useAdminRfqs({ page, limit: 20, q: search || undefined, status })

  return (
    <>
      <PageHeader
        title="Điều phối đơn sỉ"
        description="Mời thêm xưởng, chia sản lượng và theo dõi tiến độ các yêu cầu báo giá"
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input
          type="search"
          aria-label="Tìm yêu cầu báo giá"
          placeholder="Tìm theo tiêu đề hoặc tên khách…"
          className="max-w-sm"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            if (page > 1) setPage(1)
          }}
        />
        <select
          aria-label="Lọc theo trạng thái"
          value={status ?? ''}
          onChange={(e) => setFilter('status', e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Tất cả trạng thái</option>
          {Object.values(RfqStatus).map((s) => (
            <option key={s} value={s}>
              {LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      <RfqList query={rfqs} basePath="/admin/rfqs" empty="Không có yêu cầu báo giá nào" onPageChange={setPage} />
    </>
  )
}
