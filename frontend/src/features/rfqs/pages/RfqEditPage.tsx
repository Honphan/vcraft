import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { ImageUploader } from '@/components/common/ImageUploader'
import { PageHeader } from '@/components/common/PageHeader'
import { QueryState } from '@/components/common/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getErrorMessage } from '@/lib/api-client'
import type { Rfq } from '@/types/api'
import { RfqStatus } from '@/types/enums'
import { ReferenceImage } from '../components/ReferenceImage'
import { useChangeReferenceImage, useRfq, useUpdateRfq } from '../hooks'
import { rfqSchema, type RfqFormValues, type RfqInput } from '../schemas'

function ReferenceImageSection({ rfq }: { rfq: Rfq }) {
  const change = useChangeReferenceImage(rfq)
  return (
    <section aria-labelledby="reference-heading" className="space-y-3">
      <h2 id="reference-heading" className="font-semibold">
        Ảnh tham khảo
      </h2>
      <p className="text-sm text-muted-foreground">
        Chỉ bạn, ban quản lý và các xưởng được mời xem được ảnh này.
      </p>
      <ReferenceImage rfq={rfq} />
      <ImageUploader
        maxFiles={1}
        hint={rfq.referenceImageUrl ? 'Chọn ảnh mới để thay ảnh hiện tại' : undefined}
        isUploading={change.isPending}
        onUpload={async ([file]) => {
          try {
            await change.mutateAsync(file)
            toast.success('Đã lưu ảnh tham khảo')
          } catch (err) {
            toast.error(getErrorMessage(err))
            throw err
          }
        }}
      />
      {rfq.referenceImageUrl && (
        <ConfirmDialog
          trigger={
            <Button type="button" size="sm" variant="outline">
              Xoá ảnh tham khảo
            </Button>
          }
          title="Xoá ảnh tham khảo?"
          description="Các xưởng sẽ không còn thấy ảnh này."
          confirmLabel="Xoá ảnh"
          onConfirm={() => change.mutateAsync(null).then(() => toast.success('Đã xoá ảnh tham khảo'))}
        />
      )}
    </section>
  )
}

function RfqEditForm({ rfq }: { rfq: Rfq }) {
  const navigate = useNavigate()
  const update = useUpdateRfq(rfq.id)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RfqFormValues, unknown, RfqInput>({
    resolver: zodResolver(rfqSchema),
    defaultValues: {
      title: rfq.title,
      description: rfq.description ?? '',
      quantity: rfq.quantity,
      requiredDate: rfq.requiredDate?.slice(0, 10) ?? '',
      deliveryAddress: rfq.deliveryAddress ?? '',
    },
  })

  const onSubmit = handleSubmit(async ({ title, description, quantity, requiredDate, deliveryAddress }) => {
    try {
      await update.mutateAsync({
        version: rfq.version,
        body: {
          title,
          quantity,
          description: description || null,
          requiredDate: requiredDate || null,
          deliveryAddress: deliveryAddress || null,
        },
      })
      toast.success('Đã lưu yêu cầu')
      navigate(`/buyer/rfqs/${rfq.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="grid content-start gap-4" noValidate>
      <FormField id="title" label="Tiêu đề" error={errors.title?.message}>
        <Input id="title" {...register('title')} />
      </FormField>
      {rfq.artwork && (
        <p className="text-sm text-muted-foreground">
          Mẫu tranh: <strong className="text-foreground">{rfq.artwork.title}</strong>
        </p>
      )}
      <FormField id="description" label="Mô tả chi tiết" error={errors.description?.message}>
        <Textarea id="description" rows={6} {...register('description')} />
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
      <div className="flex gap-2">
        <Button type="submit" disabled={update.isPending}>
          {update.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
        </Button>
        <Button type="button" variant="outline" onClick={() => navigate(`/buyer/rfqs/${rfq.id}`)}>
          Quay lại
        </Button>
      </div>
    </form>
  )
}

/** Chỉ sửa được bản nháp; đã gửi cho xưởng thì quay về trang chi tiết. */
export default function RfqEditPage() {
  const { id = '' } = useParams()
  const rfq = useRfq(id)
  return (
    <QueryState query={rfq}>
      {(r) =>
        r.status === RfqStatus.DRAFT ? (
          <>
            <PageHeader title="Sửa yêu cầu báo giá" description="Sau khi gửi cho xưởng sẽ không sửa được nữa" />
            <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
              <RfqEditForm rfq={r} />
              <ReferenceImageSection rfq={r} />
            </div>
          </>
        ) : (
          <Navigate to={`/buyer/rfqs/${r.id}`} replace />
        )
      }
    </QueryState>
  )
}
