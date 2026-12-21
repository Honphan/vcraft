import { ImagePlus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ImageUploader } from '@/components/common/ImageUploader'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd, imageVariant } from '@/lib/format'
import { useMyArtworks, useUploadArtworkImages } from '../hooks'
import { ArtworkSalesPanel } from '../components/ArtworkSalesPanel'

function ArtworkRowUploadPanel({ artworkId, title }: { artworkId: string; title: string }) {
  const upload = useUploadArtworkImages(artworkId)
  return (
    <div className="border-t border-border/70 bg-muted/30 p-4">
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        Tải ảnh mới cho tác phẩm “{title}” (lưu tự động qua Cloudinary hoặc Storage đã cấu hình)
      </p>
      <ImageUploader
        isUploading={upload.isPending}
        onUpload={async (files) => {
          try {
            await upload.mutateAsync(files)
            toast.success(`Đã tải lên ${files.length} ảnh cho “${title}”`)
          } catch (err) {
            toast.error(getErrorMessage(err))
            throw err
          }
        }}
      />
    </div>
  )
}

export default function MyArtworksPage() {
  const artworks = useMyArtworks()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [salesId, setSalesId] = useState<string | null>(null)

  return (
    <>
      <PageHeader
        title="Tác phẩm của xưởng"
        actions={
          <Button asChild>
            <Link to="/artisan/artworks/new">Thêm tác phẩm</Link>
          </Button>
        }
      />
      <QueryState
        query={artworks}
        isEmpty={(d) => d.length === 0}
        empty="Xưởng chưa có tác phẩm nào"
      >
        {(items) => (
          <ul className="divide-y rounded-lg border">
            {items.map((a) => {
              const isExpanded = expandedId === a.id
              return (
                <li key={a.id}>
                  <div className="flex flex-wrap items-center gap-4 p-3">
                    <div className="size-14 shrink-0 overflow-hidden rounded-md bg-muted">
                      {a.coverUrl && (
                        <img
                          src={imageVariant(a.coverUrl, 'thumb')}
                          alt=""
                          className="size-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{a.title}</p>
                      <p className="text-sm text-muted-foreground">{formatVnd(a.displayPrice)}</p>
                      <p className="text-xs text-muted-foreground">
                        Tồn {a.stockQuantity} tranh ·{' '}
                        {a.saleEnabled ? 'Đã bật bán trực tiếp' : 'Chưa bật bán trực tiếp'}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-expanded={salesId === a.id}
                      onClick={() => {
                        setSalesId(salesId === a.id ? null : a.id)
                        setExpandedId(null)
                      }}
                    >
                      {salesId === a.id ? 'Đóng quản lý giá & kho' : 'Giá & tồn kho'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setExpandedId(isExpanded ? null : a.id)
                        setSalesId(null)
                      }}
                    >
                      <ImagePlus className="size-3.5" aria-hidden="true" />
                      {isExpanded ? 'Đóng tải ảnh' : 'Tải ảnh lên'}
                    </Button>
                  </div>
                  {isExpanded && <ArtworkRowUploadPanel artworkId={a.id} title={a.title} />}
                  {salesId === a.id && <ArtworkSalesPanel artwork={a} />}
                </li>
              )
            })}
          </ul>
        )}
      </QueryState>
    </>
  )
}
