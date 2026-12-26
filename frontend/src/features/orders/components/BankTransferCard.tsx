import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { CopyButton } from '@/components/common/CopyButton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateTime, formatVnd } from '@/lib/format'
import type { Order } from '@/types/api'

function CopyRow({ label, value, children }: { label: string; value?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="font-medium break-words">{children}</dd>
      </div>
      {value && <CopyButton value={value} label={label.toLowerCase()} />}
    </div>
  )
}

/** Hướng dẫn chuyển khoản, hiện ngay sau khi đặt và ở trang đơn: mã VietQR điền sẵn, hoặc chép tay từng ô. */
export function BankTransferCard({ order }: { order: Order }) {
  const info = order.bankTransfer
  if (!info) return null
  const phone = order.workshop.contactPhone

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chuyển khoản cho xưởng</CardTitle>
      </CardHeader>
      <CardContent className="@container space-y-4 text-sm">
        {info.overdue ? (
          <p role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            <span>
              {info.instructions}
              {info.confirmBy && ` Hạn đối soát: ${formatDateTime(info.confirmBy)}.`}
            </span>
          </p>
        ) : (
          <p>{info.instructions}</p>
        )}
        {info.ready && info.payBy && (
          <p className="rounded-md border border-hoe bg-hoe/15 p-3">
            Chuyển trước <strong>{formatDateTime(info.payBy)}</strong>.
          </p>
        )}
        {info.ready && info.bank && (
          <div className="grid gap-5 @lg:grid-cols-[auto_1fr]">
            {info.qr && (
              <figure className="mx-auto w-52 text-center">
                <img
                  src={info.qr}
                  alt="Mã VietQR đã điền sẵn tài khoản, số tiền và nội dung"
                  className="w-full rounded-lg border bg-white p-1"
                />
                <figcaption className="mt-1.5 text-xs text-muted-foreground">Quét bằng ứng dụng ngân hàng</figcaption>
              </figure>
            )}
            <dl className="min-w-0 space-y-3">
              <CopyRow label="Ngân hàng">{info.bank.name}</CopyRow>
              <CopyRow label="Số tài khoản" value={info.bank.accountNumber}>
                <span className="font-mono">{info.bank.accountNumber}</span>
              </CopyRow>
              <CopyRow label="Chủ tài khoản">{info.bank.accountHolder}</CopyRow>
              <CopyRow label="Số tiền" value={String(Number(info.amount))}>
                {formatVnd(info.amount)}
              </CopyRow>
              <CopyRow label="Nội dung" value={info.content}>
                <span className="font-mono break-all">{info.content}</span>
              </CopyRow>
            </dl>
          </div>
        )}
        {phone && (
          <p className="text-muted-foreground">
            Cần hỗ trợ? Gọi xưởng:{' '}
            <a href={`tel:${phone}`} className="font-medium text-primary hover:underline">
              {phone}
            </a>
          </p>
        )}
      </CardContent>
    </Card>
  )
}
