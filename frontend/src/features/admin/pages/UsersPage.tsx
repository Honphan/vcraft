import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { LABELS, UserRole, UserStatus } from '@/types/enums'
import { CreateUserDialog } from '../components/CreateUserDialog'
import { useAdminUsers, useUpdateUserStatus } from '../hooks'

const ROLE_OPTIONS: UserRole[] = [UserRole.ARTISAN, UserRole.BUYER, UserRole.ADMIN]
const STATUS_OPTIONS: UserStatus[] = [UserStatus.ACTIVE, UserStatus.PENDING, UserStatus.LOCKED]

export default function UsersPage() {
  const [q, setQ] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<UserStatus | ''>('')

  const users = useAdminUsers({
    q: q.trim() || undefined,
    role: role || undefined,
    status: status || undefined,
    limit: 50,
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
          onChange={(e) => setQ(e.target.value)}
          aria-label="Tìm tài khoản"
        />
        <select
          aria-label="Lọc theo vai trò"
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole | '')}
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
          value={status}
          onChange={(e) => setStatus(e.target.value as UserStatus | '')}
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
                  const next = u.status === UserStatus.LOCKED ? UserStatus.ACTIVE : UserStatus.LOCKED
                  return (
                    <tr key={u.id}>
                      <td className="p-3">{u.fullName}</td>
                      <td className="p-3">{u.email}</td>
                      <td className="p-3">{LABELS[u.role]}</td>
                      <td className="p-3">
                        <StatusBadge status={u.status} />
                      </td>
                      <td className="p-3 text-right">
                        {u.role !== UserRole.ADMIN && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateStatus.isPending}
                            onClick={() =>
                              updateStatus
                                .mutateAsync({ id: u.id, status: next })
                                .then(() =>
                                  toast.success(
                                    next === UserStatus.LOCKED ? 'Đã khoá tài khoản' : 'Đã kích hoạt tài khoản',
                                  ),
                                )
                                .catch((err) => toast.error(getErrorMessage(err)))
                            }
                          >
                            {next === UserStatus.LOCKED ? 'Khoá' : 'Kích hoạt'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </>
  )
}
