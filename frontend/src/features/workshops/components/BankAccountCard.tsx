import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { LoadError } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import type { Workshop } from '@/types/api'
import { useBanks, useRemoveBankAccount, useSetBankAccount } from '../hooks'
import { bankAccountSchema, type BankAccountInput } from '../schemas'

function BankAccountForm({ workshop, onClose }: { workshop: Workshop; onClose?: () => void }) {
  const banks = useBanks()
  const save = useSetBankAccount()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BankAccountInput>({
    resolver: zodResolver(bankAccountSchema),
    defaultValues: {
      bankBin: workshop.bankBin ?? '',
      accountNumber: workshop.bankAccountNumber ?? '',
      accountHolder: workshop.bankAccountHolder ?? '',
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      toast.success('Đã lưu tài khoản nhận tiền')
      onClose?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  if (banks.isError) return <LoadError error={banks.error} onRetry={() => void banks.refetch()} />
  if (!banks.data) return <p className="text-sm text-muted-foreground">Đang tải danh sách ngân hàng…</p>

  return (
    <form onSubmit={onSubmit} className="grid gap-3" noValidate>
      <FormField id="bankBin" label="Ngân hàng" error={errors.bankBin?.message}>
        <select
          id="bankBin"
          aria-invalid={Boolean(errors.bankBin)}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          {...register('bankBin')}
        >
          <option value="">Chọn ngân hàng</option>
          {banks.data.map((bank) => (
            <option key={bank.bin} value={bank.bin}>
              {bank.name}
            </option>
          ))}
        </select>
      </FormField>
      <FormField id="accountNumber" label="Số tài khoản" error={errors.accountNumber?.message}>
        <Input id="accountNumber" autoComplete="off" spellCheck={false} {...register('accountNumber')} />
      </FormField>
      <FormField
        id="accountHolder"
        label="Tên chủ tài khoản"
        error={errors.accountHolder?.message}
        hint="Hệ thống tự đổi thành chữ hoa không dấu, giống tên trên thẻ"
      >
        <Input id="accountHolder" autoComplete="off" {...register('accountHolder')} />
      </FormField>
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Đang lưu…' : 'Lưu tài khoản'}
        </Button>
        {onClose && (
          <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
            Để sau
          </Button>
        )}
      </div>
    </form>
  )
}

/** Tài khoản nhận chuyển khoản. Chưa khai thì khách chỉ chọn được thanh toán khi nhận hàng. */
export function BankAccountCard({ workshop }: { workshop: Workshop }) {
  const [editing, setEditing] = useState(false)
  const banks = useBanks()
  const remove = useRemoveBankAccount()
  const hasAccount = Boolean(workshop.bankAccountNumber)

  return (
    <section id="bank-account" aria-label="Tài khoản nhận tiền" className="scroll-mt-6 space-y-3">
      <h2 className="text-lg font-semibold">Tài khoản nhận tiền</h2>
      <p className="text-sm text-muted-foreground">
        Tiền khách chuyển khoản vào thẳng tài khoản này và xưởng tự xác nhận đã nhận.
        {!hasAccount && ' Khi chưa có tài khoản, khách chỉ đặt được đơn thanh toán khi nhận hàng.'}
      </p>
      {hasAccount && !editing ? (
        <div className="space-y-3 rounded-lg border p-3 text-sm">
          <div>
            <p className="font-medium">
              {banks.data?.find((bank) => bank.bin === workshop.bankBin)?.name ?? 'Ngân hàng'}
            </p>
            <p className="font-mono break-all">{workshop.bankAccountNumber}</p>
            <p className="text-muted-foreground">{workshop.bankAccountHolder}</p>
          </div>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
              Đổi tài khoản
            </Button>
            <ConfirmDialog
              trigger={
                <Button type="button" size="sm" variant="ghost">
                  Gỡ tài khoản
                </Button>
              }
              title="Gỡ tài khoản nhận tiền?"
              description="Khách sẽ không chọn được chuyển khoản khi mua tranh của xưởng."
              confirmLabel="Gỡ tài khoản"
              onConfirm={() => remove.mutateAsync(undefined).then(() => toast.success('Đã gỡ tài khoản'))}
            />
          </div>
        </div>
      ) : (
        <BankAccountForm workshop={workshop} onClose={hasAccount ? () => setEditing(false) : undefined} />
      )}
    </section>
  )
}
