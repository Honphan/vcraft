import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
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
import { getErrorMessage } from '@/lib/api-client'
import { formatDate } from '@/lib/format'
import type { Bid, Rfq } from '@/types/api'
import { useSubmitBid } from '../hooks'
import { bidSchema, type BidFormValues, type BidInput } from '../schemas'

interface BidFormDialogProps {
  rfq: Rfq
  triggerLabel?: string
  initialBid?: Pick<Bid, 'unitPrice' | 'offeredQuantity' | 'leadDays' | 'message'> | null
}

/** Nghệ nhân chào giá (hoặc gửi lại báo giá sau khi đã rút) cho một yêu cầu báo giá. */
export function BidFormDialog({
  rfq,
  triggerLabel = 'Chào giá',
  initialBid = null,
}: BidFormDialogProps) {
  const [open, setOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const submit = useSubmitBid(rfq.id)

  const defaultValues: Partial<BidFormValues> = initialBid
    ? {
        unitPrice: initialBid.unitPrice,
        offeredQuantity: initialBid.offeredQuantity,
        leadDays: initialBid.leadDays,
        message: initialBid.message ?? '',
      }
    : { offeredQuantity: rfq.quantity, leadDays: 30 }

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BidFormValues, unknown, BidInput>({
    resolver: zodResolver(bidSchema),
    defaultValues,
  })

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setActionError(null)
      reset(defaultValues)
    }
    setOpen(nextOpen)
  }

  const onSubmit = handleSubmit(async (values) => {
    setActionError(null)
    try {
      await submit.mutateAsync(values)
      toast.success(initialBid ? 'Đã gửi lại báo giá' : 'Đã gửi báo giá')
      reset()
      setOpen(false)
    } catch (err) {
      const message = getErrorMessage(err)
      setActionError(message)
      toast.error(message)
    }
  })

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">{triggerLabel}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{triggerLabel}</DialogTitle>
          <DialogDescription>
            {rfq.title} · {rfq.quantity.toLocaleString('vi-VN')} bản
            {rfq.requiredDate && ` · cần trước ${formatDate(rfq.requiredDate)}`}
            {rfq.deliveryAddress && ` · giao tới ${rfq.deliveryAddress}`}
          </DialogDescription>
        </DialogHeader>
        <form id="bid-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="unitPrice" label="Đơn giá (VND / bản)" error={errors.unitPrice?.message}>
            <Input id="unitPrice" type="number" min={0} inputMode="numeric" {...register('unitPrice')} />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField id="offeredQuantity" label="Số lượng nhận làm" error={errors.offeredQuantity?.message}>
              <Input
                id="offeredQuantity"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                {...register('offeredQuantity')}
              />
            </FormField>
            <FormField id="leadDays" label="Số ngày hoàn thành" error={errors.leadDays?.message}>
              <Input
                id="leadDays"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                {...register('leadDays')}
              />
            </FormField>
          </div>
          <FormField id="message" label="Lời nhắn" error={errors.message?.message}>
            <Textarea id="message" rows={3} {...register('message')} />
          </FormField>
          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
          )}
        </form>
        <DialogFooter>
          <Button type="submit" form="bid-form" disabled={submit.isPending} aria-busy={submit.isPending}>
            {submit.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {submit.isPending ? 'Đang gửi…' : 'Gửi báo giá'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
