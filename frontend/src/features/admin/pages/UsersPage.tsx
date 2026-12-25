import { useState } from 'react'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePageParam } from '@/hooks/usePageParam'
import { getErrorMessage } from '@/lib/api-client'
import { LABELS, UserRole, UserStatus } from '@/types/enums'
import { CreateUserDialog } from '../components/CreateUserDialog'
import { useAdminUsers, useUpdateUserStatus } from '../hooks'

const ROLE_OPTIONS: UserRole[] = [UserRole.ARTISAN, UserRole.BUYER, UserRole.ADMIN]
const STATUS_OPTIONS: UserStatus[] = [UserStatus.ACTIVE, UserStatus.PENDING, UserStatus.LOCKED]

export default function UsersPage() {
  const [q, setQ] = useState('')
  const search = useDebouncedValue(q.trim(), 300)
  const { page, setPage, params, setFilter } = usePageParam()
  const role = ROLE_OPTIONS.find((r) => r === params.get('role'))
  const status = STATUS_OPTIONS.find((s) => s === params.get('status'))

  const users = useAdminUsers({
    q: search || undefined,
    role,
    status,
    page,
    limit: 20,
  })
  const updateStatus = useUpdateUserStatus()

  return (
    <>
      <PageHeader
        title="Tài khoản"
        description="Cấp, khoá, mở khoá tài khoản trong hệ thống"
        actions={<CreateUserDialog />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input
          type="search"
          placeholder="Tìm theo email hoặc họ tên…"
          className="max-w-sm"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            if (page > 1) setPage(1)
          }}
          aria-label="Tìm tài khoản"
        />
        <select
          aria-label="Lọc theo vai trò"
          value={role ?? ''}
          onChange={(e) => setFilter('role', e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <option value="">Tất cả vai trò</option>
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {LABELS[r]}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc theo trạng thái"
          value={status ?? ''}
          onChange={(e) => setFilter('status', e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <option value="">Tất cả trạng thái</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      <QueryState query={users} isEmpty={(d) => d.items.length === 0} empty="Không tìm thấy tài khoản">
        {(data) => (
          <>
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="p-3">Họ tên</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Vai trò</th>
                    <th className="p-3">Trạng thái</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.items.map((u) => {
                    return (
                      <tr key={u.id}>
                        <td className="p-3">{u.fullName}</td>
                        <td className="p-3">{u.email}</td>
                        <td className="p-3">{LABELS[u.role]}</td>
                        <td className="p-3">
                          <StatusBadge status={u.status} />
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex justify-end gap-2">
                            {u.status !== UserStatus.ACTIVE && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={updateStatus.isPending}
                                onClick={() =>
                                  updateStatus
                                    .mutateAsync({ id: u.id, status: UserStatus.ACTIVE })
                                    .then(() => toast.success('Đã kích hoạt tài khoản'))
                                    .catch((err) => toast.error(getErrorMessage(err)))
                                }
                              >
                                Kích hoạt
                              </Button>
                            )}
                            {u.role !== UserRole.ADMIN && u.status !== UserStatus.LOCKED && (
                              <ConfirmDialog
                                trigger={
                                  <Button size="sm" variant="outline">
                                    Khoá
                                  </Button>
                                }
                                title={`Khoá tài khoản ${u.fullName}?`}
                                description={
                                  u.role === UserRole.ARTISAN
                                    ? 'Nghệ nhân bị đăng xuất, xưởng và tranh bị ẩn khỏi trang công khai cho tới khi mở khoá.'
                                    : 'Khách bị đăng xuất và không đăng nhập được cho tới khi mở khoá.'
                                }
                                confirmLabel="Khoá tài khoản"
                                onConfirm={() =>
                                  updateStatus
                                    .mutateAsync({ id: u.id, status: UserStatus.LOCKED })
                                    .then(() => toast.success('Đã khoá tài khoản'))
                                }
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onPageChange={setPage}
              label="tài khoản"
              unit="tài khoản"
            />
          </>
        )}
      </QueryState>
    </>
  )
}
