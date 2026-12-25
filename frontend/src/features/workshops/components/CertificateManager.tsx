import { zodResolver } from '@hookform/resolvers/zod'
import { Award, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FormField } from '@/components/common/FormField'
import { ImageUploader } from '@/components/common/ImageUploader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/api-client'
import { formatDate, imageVariant } from '@/lib/format'
import type { WorkshopCertificate } from '@/types/api'
import { useAddCertificate, useRemoveCertificate, useSetCertificateImage } from '../hooks'
import { certificateSchema, type CertificateFormValues, type CertificateInput } from '../schemas'

/** Khớp với giới hạn ở backend */
const MAX_CERTIFICATES = 10

function CertificateItem({ certificate }: { certificate: WorkshopCertificate }) {
  const setImage = useSetCertificateImage()
  const remove = useRemoveCertificate()
  return (
    <li className="space-y-3 rounded-lg border p-3">
      <div className="flex items-start gap-3">
        {certificate.imageUrl ? (
          <a href={imageVariant(certificate.imageUrl, 'large')} target="_blank" rel="noreferrer" className="shrink-0">
            <img
              src={imageVariant(certificate.imageUrl, 'thumb')}
              alt={`Ảnh chứng nhận ${certificate.name}`}
              className="size-14 rounded-md object-cover"
            />
          </a>
        ) : (
          <Award className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium break-words">{certificate.name}</p>
          <p className="text-muted-foreground">
            {certificate.issuer}
            {certificate.issuedOn && ` · cấp ngày ${formatDate(certificate.issuedOn)}`}
          </p>
          <Badge variant={certificate.verifiedAt ? 'secondary' : 'outline'} className="mt-1">
            {certificate.verifiedAt ? 'Đã xác minh' : 'Chờ ban quản lý xác minh'}
          </Badge>
        </div>
        <ConfirmDialog
          trigger={
            <Button type="button" size="icon-sm" variant="ghost" aria-label={`Xoá chứng nhận ${certificate.name}`}>
              <Trash2 aria-hidden="true" />
            </Button>
          }
          title="Xoá chứng nhận?"
          description={`“${certificate.name}” sẽ không còn hiển thị ở hồ sơ xưởng.`}
          confirmLabel="Xoá chứng nhận"
          onConfirm={() => remove.mutateAsync(certificate.id).then(() => toast.success('Đã xoá chứng nhận'))}
        />
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-primary">
          {certificate.imageUrl ? 'Thay ảnh chứng nhận' : 'Thêm ảnh chứng nhận'}
        </summary>
        <div className="pt-3">
          <ImageUploader
            maxFiles={1}
            hint="Đổi ảnh thì ban quản lý cần xác minh lại"
            isUploading={setImage.isPending}
            onUpload={async ([file]) => {
              try {
                await setImage.mutateAsync({ id: certificate.id, file })
                toast.success('Đã lưu ảnh chứng nhận')
              } catch (err) {
                toast.error(getErrorMessage(err))
                throw err
              }
            }}
          />
        </div>
      </details>
    </li>
  )
}

export function CertificateManager({ certificates }: { certificates: WorkshopCertificate[] }) {
  const add = useAddCertificate()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CertificateFormValues, unknown, CertificateInput>({
    resolver: zodResolver(certificateSchema),
    defaultValues: { name: '', issuer: '', issuedOn: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await add.mutateAsync(values)
      reset()
      toast.success('Đã thêm chứng nhận, chờ ban quản lý xác minh')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <section aria-labelledby="certificates-heading" className="space-y-4">
      <div>
        <h2 id="certificates-heading" className="text-lg font-semibold">
          Chứng nhận chất lượng
        </h2>
        <p className="text-sm text-muted-foreground">Khách chỉ thấy chứng nhận đã được ban quản lý xác minh.</p>
      </div>
      {certificates.length > 0 && (
        <ul className="space-y-3">
          {certificates.map((c) => (
            <CertificateItem key={c.id} certificate={c} />
          ))}
        </ul>
      )}
      {certificates.length < MAX_CERTIFICATES && (
        <form onSubmit={(e) => void onSubmit(e)} className="grid gap-3 rounded-lg border border-dashed p-4" noValidate>
          <FormField id="certificate-name" label="Tên chứng nhận" error={errors.name?.message}>
            <Input id="certificate-name" placeholder="Nghệ nhân ưu tú, OCOP 4 sao…" {...register('name')} />
          </FormField>
          <FormField id="certificate-issuer" label="Nơi cấp" error={errors.issuer?.message}>
            <Input id="certificate-issuer" {...register('issuer')} />
          </FormField>
          <FormField id="certificate-date" label="Ngày cấp (không bắt buộc)" error={errors.issuedOn?.message}>
            <Input id="certificate-date" type="date" {...register('issuedOn')} />
          </FormField>
          <div>
            <Button type="submit" variant="outline" disabled={add.isPending}>
              Thêm chứng nhận
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
