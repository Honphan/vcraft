import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ImageManager } from '@/components/common/ImageManager'
import { ImageUploader } from '@/components/common/ImageUploader'
import { PageHeader } from '@/components/common/PageHeader'
import { LoadError } from '@/components/common/QueryState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { LocationPickerMap } from '@/features/map/components/LocationPickerMap'
import { getErrorMessage } from '@/lib/api-client'
import { WorkshopApproval } from '@/types/enums'
import { BankAccountCard } from '../components/BankAccountCard'
import { CertificateManager } from '../components/CertificateManager'
import {
  useMyWorkshop,
  useRemoveWorkshopImage,
  useResubmitWorkshop,
  useSaveMyWorkshop,
  useUploadWorkshopImages,
} from '../hooks'
import { workshopProfileSchema, type WorkshopProfileInput } from '../schemas'
import type { z } from 'zod'

type FormValues = z.input<typeof workshopProfileSchema>

function toFiniteNumber(val: unknown): number | null {
  if (val === '' || val === null || val === undefined) return null
  const num = Number(val)
  return Number.isFinite(num) ? num : null
}

export default function WorkshopProfilePage() {
  const mine = useMyWorkshop()
  const workshop = mine.data ?? null
  const save = useSaveMyWorkshop(Boolean(workshop))
  const upload = useUploadWorkshopImages()
  const removeImage = useRemoveWorkshopImage()
  const resubmit = useResubmitWorkshop()

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<FormValues, unknown, WorkshopProfileInput>({ resolver: zodResolver(workshopProfileSchema) })

  const watchedLat = useWatch({ control, name: 'latitude' })
  const watchedLng = useWatch({ control, name: 'longitude' })

  // Đổ dữ liệu xưởng vào form khi tải xong. Tải ảnh hay thêm chứng nhận cũng làm hồ sơ tải lại,
  // khi đó giữ nguyên những ô đang sửa dở.
  useEffect(() => {
    if (workshop) {
      reset(
        {
          name: workshop.name,
          story: workshop.story ?? '',
          address: workshop.address ?? '',
          latitude: workshop.latitude ?? '',
          longitude: workshop.longitude ?? '',
          visitingEnabled: workshop.visitingEnabled,
          visitingHours: workshop.visitingHours ?? '',
          contactPhone: workshop.contactPhone ?? '',
        },
        { keepDirtyValues: true },
      )
    }
  }, [workshop, reset])

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      reset(getValues())
      toast.success('Đã lưu hồ sơ xưởng')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  async function handleResubmit() {
    try {
      await resubmit.mutateAsync(undefined)
      toast.success('Đã gửi hồ sơ để duyệt lại')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <>
      <PageHeader
        title="Hồ sơ xưởng"
        description="Lịch sử gia đình, hình ảnh xưởng và giờ đón khách"
        actions={workshop && <StatusBadge status={workshop.approvalStatus} />}
      />
      {mine.isError && (
        <div className="mb-6">
          <LoadError error={mine.error} onRetry={() => void mine.refetch()} />
        </div>
      )}
      {workshop?.approvalStatus === WorkshopApproval.REJECTED && (
        <div role="status" className="mb-6 space-y-3 rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm">
          <p>
            <strong>Hồ sơ bị từ chối.</strong> {workshop.reviewNote ?? 'Liên hệ ban quản lý để biết lý do.'}
          </p>
          <p>Hãy sửa hồ sơ, lưu lại rồi gửi duyệt lần nữa.</p>
          <Button size="sm" disabled={isDirty || resubmit.isPending} onClick={() => void handleResubmit()}>
            Gửi duyệt lại
          </Button>
          {isDirty && <p className="text-muted-foreground">Lưu thay đổi trước khi gửi duyệt lại.</p>}
        </div>
      )}
      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="name" label="Tên xưởng" error={errors.name?.message}>
            <Input id="name" {...register('name')} />
          </FormField>
          <FormField id="story" label="Câu chuyện làm nghề" error={errors.story?.message}>
            <Textarea id="story" rows={6} {...register('story')} />
          </FormField>
          <FormField id="address" label="Địa chỉ" error={errors.address?.message}>
            <Input id="address" {...register('address')} />
          </FormField>
          <FormField
            id="contactPhone"
            label="Số điện thoại liên hệ"
            error={errors.contactPhone?.message}
            hint="Không hiện công khai. Chỉ khách có đơn hoặc đã chốt báo giá với xưởng mới thấy."
          >
            <Input id="contactPhone" type="tel" autoComplete="tel" placeholder="0912 345 678" {...register('contactPhone')} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="latitude" label="Vĩ độ" error={errors.latitude?.message} hint="Ví dụ 21.0546">
              <Input id="latitude" inputMode="decimal" {...register('latitude')} />
            </FormField>
            <FormField id="longitude" label="Kinh độ" error={errors.longitude?.message} hint="Ví dụ 106.0870">
              <Input id="longitude" inputMode="decimal" {...register('longitude')} />
            </FormField>
          </div>
          <LocationPickerMap
            latitude={toFiniteNumber(watchedLat)}
            longitude={toFiniteNumber(watchedLng)}
            onSelect={(lat, lng) => {
              setValue('latitude', lat, { shouldDirty: true, shouldValidate: true })
              setValue('longitude', lng, { shouldDirty: true, shouldValidate: true })
            }}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('visitingEnabled')} className="accent-primary" />
            Mở cửa đón khách tham quan / trải nghiệm
          </label>
          <FormField id="visitingHours" label="Giờ đón khách" error={errors.visitingHours?.message}>
            <Input id="visitingHours" placeholder="8:00 – 17:00, thứ 2 – chủ nhật" {...register('visitingHours')} />
          </FormField>
          <div>
            <Button type="submit" disabled={save.isPending || !mine.isSuccess}>
              {workshop ? 'Lưu thay đổi' : 'Tạo hồ sơ xưởng'}
            </Button>
          </div>
        </form>

        <div className="space-y-10">
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Ảnh xưởng</h2>
            {workshop ? (
              <>
                <ImageManager
                  images={workshop.images ?? []}
                  title={workshop.name}
                  onRemove={(id) => removeImage.mutateAsync(id)}
                />
                <ImageUploader
                  isUploading={upload.isPending}
                  onUpload={(files) =>
                    upload.mutateAsync(files).then(
                      () => toast.success('Đã tải ảnh lên'),
                      (err) => toast.error(getErrorMessage(err)),
                    )
                  }
                />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Tạo hồ sơ xưởng trước rồi tải ảnh lên.</p>
            )}
          </section>
          {workshop && <BankAccountCard workshop={workshop} />}
          {workshop && <CertificateManager certificates={workshop.certificates ?? []} />}
        </div>
      </div>
    </>
  )
}
