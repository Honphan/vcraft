import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { ArtworkForm } from '../components/ArtworkForm'
import { ArtworkImagesSection, DeleteArtworkButton, InventorySection } from '../components/ArtworkManageSections'
import { useMyArtwork } from '../hooks'

function EditArtwork({ id }: { id: string }) {
  const artwork = useMyArtwork(id)
  return (
    <QueryState query={artwork}>
      {(a) => (
        <>
          <PageHeader
            title={a.title}
            description="Sửa thông tin, tồn kho và ảnh của tác phẩm"
            actions={<StatusBadge status={a.status} />}
          />
          <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
            <ArtworkForm artwork={a} />
            <div className="space-y-8">
              <InventorySection artwork={a} />
              <ArtworkImagesSection artwork={a} />
              <DeleteArtworkButton artwork={a} />
            </div>
          </div>
        </>
      )}
    </QueryState>
  )
}

/** Dùng cho cả thêm mới (`/artworks/new`) và sửa (`/artworks/:id/edit`). */
export default function ArtworkFormPage() {
  const { id } = useParams()
  if (id) return <EditArtwork key={id} id={id} />
  return (
    <>
      <PageHeader title="Thêm tác phẩm" description="Nhập thông tin và chọn ảnh. Lưu xong bạn có thể nhập tồn kho" />
      <ArtworkForm />
    </>
  )
}
