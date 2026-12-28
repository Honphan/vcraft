import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ImagePicker } from '@/components/common/ImagePicker'
import { LoadError } from '@/components/common/QueryState'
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
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useBanks } from '@/features/workshops/hooks'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd } from '@/lib/format'
import type { Order } from '@/types/api'
import type { OrderScope } from '../api'
import { useRequestRefund } from '../hooks'
import { refundRequestSchema, type RefundRequestInput } from '../schemas'

/** Hộp thoại gửi yêu cầu hoàn tiền kèm tài khoản ngân hàng nhận tiền và ảnh minh chứng. */
export function RefundRequestDialog({ order, scope }: { order: Order; scope: OrderScope }) {
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [imageError, setImageError] = useState<string | null>(null)
  const banks = useBanks()
  const request = useRequestRefund(order.id)
  const requireEvidence = scope === 'mine'

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RefundRequestInput>({
    resolver: zodResolver(refundRequestSchema),
    defaultValues: {
      reason: '',
      bankBin: '',
      bankAccountNumber: '',
      bankAccountHolder: '',
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    if (requireEvidence && files.length === 0) {
      setImageError('Vui lòng tải lên ít nhất 1 ảnh minh chứng')
      return
    }
    setImageError(null)
    try {
      await request.mutateAsync({ ...values, files })
      toast.success('Đã gửi yêu cầu hoàn tiền cho Ban quản lý')
      reset()
      setFiles([])
      setOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <Dialog open={open} onOpenChange={(next) => !request.isPending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          Yêu cầu hoàn tiền
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Yêu cầu hoàn tiền</DialogTitle>
          <DialogDescription>
            Yêu cầu sẽ gửi tới Ban quản lý xem xét. Nếu được chấp nhận, Ban quản lý sẽ chuyển sang xưởng để hoàn trả{' '}
            <strong>{formatVnd(order.totalAmount)}</strong> về tài khoản bạn cung cấp. Trong lúc chờ, đơn tạm dừng xử lý.
          </DialogDescription>
        </DialogHeader>

        {banks.isError ? (
          <LoadError error={banks.error} onRetry={() => void banks.refetch()} />
        ) : !banks.data ? (
          <p className="text-sm text-muted-foreground">Đang tải danh sách ngân hàng…</p>
        ) : (
          <form id="refund-request-form" onSubmit={onSubmit} className="space-y-4" noValidate>
            <FormField id="refund-reason" label="Lý do hoàn tiền" error={errors.reason?.message}>
              <Textarea
                id="refund-reason"
                rows={3}
                maxLength={500}
                placeholder="Mô tả chi tiết lý do yêu cầu hoàn tiền (ví dụ: tranh hư hại khi vận chuyển, giao sai mẫu…)"
                {...register('reason')}
              />
            </FormField>

            <fieldset className="space-y-3 rounded-lg border p-3">
              <legend className="px-1 text-sm font-medium">Tài khoản ngân hàng nhận tiền hoàn</legend>
              <FormField id="refund-bankBin" label="Ngân hàng" error={errors.bankBin?.message}>
                <select
                  id="refund-bankBin"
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
              <FormField
                id="refund-accountNumber"
                label="Số tài khoản"
                error={errors.bankAccountNumber?.message}
              >
                <Input
                  id="refund-accountNumber"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Nhập số tài khoản ngân hàng"
                  {...register('bankAccountNumber')}
                />
              </FormField>
              <FormField
                id="refund-accountHolder"
                label="Tên chủ tài khoản"
                error={errors.bankAccountHolder?.message}
                hint="Hệ thống tự đổi thành chữ hoa không dấu, giống tên trên thẻ"
              >
                <Input
                  id="refund-accountHolder"
                  autoComplete="off"
                  placeholder="Ví dụ: NGUYEN VAN AN"
                  {...register('bankAccountHolder')}
                />
              </FormField>
            </fieldset>

            <div className="space-y-1.5">
              <p className="text-sm font-medium">
                Ảnh minh chứng {requireEvidence ? <span className="text-destructive">*</span> : '(không bắt buộc)'}
              </p>
              <ImagePicker
                files={files}
                onChange={(next) => {
                  setFiles(next)
                  if (next.length > 0) setImageError(null)
                }}
                maxFiles={5}
                disabled={request.isPending}
                fit="contain"
                hint="Tải lên 1–5 ảnh chụp tình trạng tranh, đóng gói hoặc minh chứng thanh toán (JPEG/PNG/WebP, tối đa 10MB/ảnh)"
              />
              {imageError && (
                <p role="alert" className="text-sm text-destructive">
                  {imageError}
                </p>
              )}
            </div>
          </form>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={request.isPending} onClick={() => setOpen(false)}>
            Quay lại
          </Button>
          <Button
            type="submit"
            form="refund-request-form"
            disabled={request.isPending || !banks.data}
          >
            {request.isPending ? 'Đang gửi…' : 'Gửi yêu cầu hoàn tiền'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
