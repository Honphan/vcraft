import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getErrorMessage } from '@/lib/api-client'
import { useCreateRfq } from '../hooks'
import { rfqSchema, type RfqFormValues, type RfqInput } from '../schemas'

export default function RfqCreatePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const create = useCreateRfq()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RfqFormValues, unknown, RfqInput>({
    resolver: zodResolver(rfqSchema),
    // Đi từ trang chi tiết tranh sang → tự điền mẫu tranh
    defaultValues: { artworkId: params.get('artworkId') ?? undefined, quantity: 100 },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const rfq = await create.mutateAsync({ ...values, requiredDate: values.requiredDate || undefined })
      toast.success('Đã lưu nháp yêu cầu báo giá')
      navigate(`/buyer/rfqs/${rfq.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <>
      <PageHeader title="Tạo yêu cầu báo giá" description="Ví dụ: 5.000 bức tranh Gà mái in logo trường, cần trong 1 tháng" />
      <form onSubmit={onSubmit} className="grid max-w-2xl gap-4" noValidate>
        <FormField id="title" label="Tiêu đề" error={errors.title?.message}>
          <Input id="title" {...register('title')} />
        </FormField>
        <FormField id="description" label="Mô tả chi tiết" error={errors.description?.message}>
          <Textarea id="description" rows={5} {...register('description')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="quantity" label="Số lượng" error={errors.quantity?.message}>
            <Input id="quantity" type="number" min={1} inputMode="numeric" {...register('quantity')} />
          </FormField>
          <FormField id="requiredDate" label="Cần hàng trước ngày" error={errors.requiredDate?.message}>
            <Input id="requiredDate" type="date" {...register('requiredDate')} />
          </FormField>
        </div>
        <FormField id="deliveryAddress" label="Địa chỉ giao hàng" error={errors.deliveryAddress?.message}>
          <Input id="deliveryAddress" autoComplete="street-address" {...register('deliveryAddress')} />
        </FormField>
        <input type="hidden" {...register('artworkId')} />
        <div>
          <Button type="submit" disabled={create.isPending}>
            Lưu nháp
          </Button>
        </div>
      </form>
    </>
  )
}
