import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { LABELS, UserStatus } from '@/types/enums'
import { useAdminUsers, useUpdateUserStatus } from '../hooks'

export default function UsersPage() {
  const [q, setQ] = useState('')
  const users = useAdminUsers({ q: q || undefined, limit: 50 })
  const updateStatus = useUpdateUserStatus()

  return (
    <>
      <PageHeader title="Tài khoản" description="Cấp, khoá, mở khoá tài khoản trong hệ thống" />
      {/* TODO: dialog cấp tài khoản cho hộ gia đình (adminUsersApi.create) */}
      <Input
        type="search"
        placeholder="Tìm theo email hoặc họ tên…"
        className="mb-4 max-w-sm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Tìm tài khoản"
      />
      <QueryState query={users} isEmpty={(d) => d.items.length === 0} empty="Không tìm thấy tài khoản">
        {(data) => (
          <div className="overflow-x-auto rounded-lg border">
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
                        {u.role !== 'ADMIN' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateStatus.isPending}
                            onClick={() =>
                              updateStatus
                                .mutateAsync({ id: u.id, status: next })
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
