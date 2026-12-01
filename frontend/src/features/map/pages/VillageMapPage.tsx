import { useState } from 'react'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { useWorkshopPins } from '@/features/workshops/hooks'
import { WorkshopMap } from '../components/WorkshopMap'

export default function VillageMapPage() {
  const pins = useWorkshopPins()
  const [openOnly, setOpenOnly] = useState(false)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title="Bản đồ làng tranh" description="Bấm vào ghim để xem thông tin xưởng" />
      <div className="mb-4 flex flex-wrap items-center gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
            className="accent-primary"
          />
          Chỉ xưởng đang mở cửa đón khách
        </label>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-son" /> Mở cửa
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-cham" /> Tạm đóng
        </span>
      </div>
      <QueryState query={pins}>
        {(data) => <WorkshopMap pins={openOnly ? data.filter((p) => p.visitingEnabled) : data} />}
      </QueryState>
    </div>
  )
}
