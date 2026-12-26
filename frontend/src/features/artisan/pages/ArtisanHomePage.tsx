import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useMyArtworks } from '@/features/artworks/hooks'
import { useWorkshopOrderCount } from '@/features/orders/hooks'
import { useInvitedRfqs } from '@/features/rfqs/hooks'
import { useMyBatches } from '@/features/traceability/hooks'
import { useMyWorkshop } from '@/features/workshops/hooks'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import { OrderStatus, UserStatus, WorkshopApproval } from '@/types/enums'

export default function ArtisanHomePage() {
  const user = useAuthStore((s) => s.user)
  const workshop = useMyWorkshop()
  const hasWorkshop = Boolean(workshop.data)
  // Khi chưa có hồ sơ xưởng các API này trả 404 (không retry) và trang hiện thẻ "tạo hồ sơ" bên dưới
  const artworks = useMyArtworks({ limit: 1 })
  const batches = useMyBatches({ limit: 1 })
  const invited = useInvitedRfqs({ limit: 1 })
  const pendingOrders = useWorkshopOrderCount(OrderStatus.PENDING)
  const confirmedOrders = useWorkshopOrderCount(OrderStatus.CONFIRMED)
  const processingOrders = useWorkshopOrderCount(OrderStatus.PROCESSING)

  if (workshop.isSuccess && !hasWorkshop) {
    return (
      <>
        <PageHeader title={`Xin chào, ${user?.fullName}`} />
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Bắt đầu bằng hồ sơ xưởng</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              Kể câu chuyện gia đình, thêm ảnh xưởng và vị trí trên bản đồ làng. Ban quản lý sẽ duyệt hồ sơ
              trước khi xưởng được trưng bày.
            </p>
            <Button asChild>
              <Link to="/artisan/profile">Tạo hồ sơ xưởng</Link>
            </Button>
          </CardContent>
        </Card>
      </>
    )
  }

  const todo = [
    {
      label: 'Đơn chờ xác nhận',
      hint: 'Quá hạn đơn sẽ tự huỷ',
      value: pendingOrders.data,
      status: OrderStatus.PENDING,
    },
    {
      label: 'Đơn đã xác nhận',
      hint: 'Chờ bắt đầu chuẩn bị',
      value: confirmedOrders.data,
      status: OrderStatus.CONFIRMED,
    },
    {
      label: 'Đơn đang chuẩn bị',
      hint: 'Chờ giao cho vận chuyển',
      value: processingOrders.data,
      status: OrderStatus.PROCESSING,
    },
  ]

  const missing = [
    workshop.data && !workshop.data.contactPhone && 'số điện thoại liên hệ',
    workshop.data && !workshop.data.bankAccountNumber && 'tài khoản nhận tiền',
  ].filter(Boolean)

  const stats = [
    { label: 'Tác phẩm', value: artworks.data?.meta.total, to: '/artisan/artworks' },
    { label: 'Lô sản xuất', value: batches.data?.meta.total, to: '/artisan/batches' },
    { label: 'Yêu cầu báo giá', value: invited.data?.meta.total, to: '/artisan/invitations' },
  ]

  return (
    <>
      <PageHeader
        title={workshop.data?.name ?? 'Xưởng của tôi'}
        actions={workshop.data && <StatusBadge status={workshop.data.approvalStatus} />}
      />
      {user?.status === UserStatus.PENDING && (
        <p className="mb-6 rounded-md border border-hoe bg-hoe/15 p-3 text-sm">
          Tài khoản đang chờ ban quản lý làng nghề duyệt.
        </p>
      )}
      {workshop.data?.approvalStatus === WorkshopApproval.REJECTED && (
        <p className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">
          Hồ sơ xưởng bị từ chối.{' '}
          <Link to="/artisan/profile" className="font-medium underline">
            Xem lý do và gửi duyệt lại
          </Link>
        </p>
      )}
      {missing.length > 0 && (
        <p className="mb-6 rounded-md border border-hoe bg-hoe/15 p-3 text-sm">
          Xưởng chưa có {missing.join(' và ')}, nên khách khó liên hệ hoặc không chuyển khoản được.{' '}
          <Link to="/artisan/profile" className="font-medium underline">
            Bổ sung trong hồ sơ xưởng
          </Link>
        </p>
      )}
      <h2 className="mb-3 text-lg font-semibold">Đơn bán lẻ cần xử lý</h2>
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {todo.map((t) => (
          <Link key={t.status} to={`/artisan/orders?status=${t.status}`}>
            <Card className={cn('transition-colors hover:border-primary', Boolean(t.value) && 'border-primary/50 bg-primary-soft/40')}>
              <CardContent className="pt-6">
                <p className="text-3xl font-semibold tabular-nums">{t.value ?? '–'}</p>
                <p className="text-sm font-medium">{t.label}</p>
                <p className="text-xs text-muted-foreground">{t.hint}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <h2 className="mb-3 text-lg font-semibold">Xưởng của bạn</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} to={s.to}>
            <Card className="transition-colors hover:border-primary">
              <CardContent className="pt-6">
                <p className="text-3xl font-semibold tabular-nums">{s.value ?? '–'}</p>
                <p className="text-sm text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  )
}
