import { zodResolver } from '@hookform/resolvers/zod'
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
import type { Rfq } from '@/types/api'
import { useSubmitBid } from '../hooks'
import { bidSchema, type BidFormValues, type BidInput } from '../schemas'

/** Nghệ nhân chào giá cho một yêu cầu báo giá. */
export function BidFormDialog({ rfq }: { rfq: Rfq }) {
  const [open, setOpen] = useState(false)
  const submit = useSubmitBid(rfq.id)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BidFormValues, unknown, BidInput>({
    resolver: zodResolver(bidSchema),
    defaultValues: { offeredQuantity: rfq.quantity, leadDays: 30 },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await submit.mutateAsync(values)
      toast.success('Đã gửi báo giá')
      reset()
      setOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Chào giá</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Chào giá</DialogTitle>
          <DialogDescription>
            {rfq.title} · {rfq.quantity.toLocaleString('vi-VN')} bản
          </DialogDescription>
        </DialogHeader>
        <form id="bid-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="unitPrice" label="Đơn giá (VND / bản)" error={errors.unitPrice?.message}>
            <Input id="unitPrice" type="number" min={0} inputMode="numeric" {...register('unitPrice')} />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField id="offeredQuantity" label="Số lượng nhận làm" error={errors.offeredQuantity?.message}>
              <Input id="offeredQuantity" type="number" min={1} {...register('offeredQuantity')} />
            </FormField>
            <FormField id="leadDays" label="Số ngày hoàn thành" error={errors.leadDays?.message}>
              <Input id="leadDays" type="number" min={1} {...register('leadDays')} />
            </FormField>
          </div>
          <FormField id="message" label="Lời nhắn" error={errors.message?.message}>
            <Textarea id="message" rows={3} {...register('message')} />
          </FormField>
        </form>
        <DialogFooter>
          <Button type="submit" form="bid-form" disabled={submit.isPending}>
            Gửi báo giá
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
