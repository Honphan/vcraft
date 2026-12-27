import { Download, ExternalLink, QrCode, RefreshCw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CopyButton } from '@/components/common/CopyButton'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/format'
import type { BatchStatus } from '@/types/enums'
import { usePublicBatchQr } from '../hooks'

interface BatchQrDialogProps {
  batchCode: string
  artworkTitle?: string
  status?: BatchStatus
  completedAt?: string | null
  /** Ảnh QR có sẵn (ví dụ data URL từ chi tiết đơn hàng); có sẵn thì không cần gọi lại API. */
  initialQrSrc?: string | null
  trigger?: ReactNode
}

/** Popup hiển thị ảnh QR thực tế của lô sản xuất để quét bằng điện thoại hoặc tải về. */
export function BatchQrDialog({
  batchCode,
  artworkTitle,
  status,
  completedAt,
  initialQrSrc,
  trigger,
}: BatchQrDialogProps) {
  const [open, setOpen] = useState(false)
  const shouldFetch = open && !initialQrSrc
  const qrQuery = usePublicBatchQr(batchCode, shouldFetch)
  const qrSrc = initialQrSrc ?? qrQuery.data ?? null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" variant="secondary" size="sm" aria-label={`Xem mã QR lô ${batchCode}`}>
            <QrCode className="size-3.5 text-primary" aria-hidden="true" />
            Xem QR
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 font-serif text-lg">
            <span>Mã QR lô</span>
            <span translate="no" className="font-mono text-primary">
              {batchCode}
            </span>
          </DialogTitle>
          <DialogDescription asChild>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {artworkTitle && <span className="font-medium text-foreground">{artworkTitle}</span>}
              {status && <StatusBadge status={status} />}
              {completedAt && <span>Hoàn thiện {formatDate(completedAt)}</span>}
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3 py-2">
          {qrSrc ? (
            <div className="rounded-xl border border-frame-border bg-white p-3 shadow-sm">
              <img
                src={qrSrc}
                alt={`Mã QR truy xuất lô ${batchCode}`}
                width={240}
                height={240}
                className="size-56 object-contain sm:size-60"
              />
            </div>
          ) : qrQuery.isError ? (
            <div
              role="alert"
              className="flex w-full flex-col items-center gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-center text-sm text-destructive"
            >
              <p>{getErrorMessage(qrQuery.error)}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void qrQuery.refetch()}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Thử tải lại QR
              </Button>
            </div>
          ) : (
            <Skeleton className="size-60 rounded-xl" />
          )}

          <p className="max-w-xs text-center text-xs leading-relaxed text-muted-foreground">
            Quét mã bằng camera điện thoại để mở trang truy xuất nguồn gốc và toàn bộ nhật ký chế tác của lô tranh.
          </p>
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={batchCode} label={`mã lô ${batchCode}`} />
            {qrSrc && (
              <Button asChild size="sm" variant="outline">
                <a href={qrSrc} download={`qr-${batchCode}.png`}>
                  <Download className="size-3.5" aria-hidden="true" />
                  Tải QR
                </a>
              </Button>
            )}
          </div>
          <Button asChild size="sm">
            <Link to={`/trace/${encodeURIComponent(batchCode)}`} onClick={() => setOpen(false)}>
              <ExternalLink className="size-3.5" aria-hidden="true" />
              Mở trang truy xuất
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
