import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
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
import { LABELS, StepKind } from '@/types/enums'
import { useAddStep } from '../hooks'
import {
  createStepSchema,
  STEP_KINDS,
  type CreateStepFormOutput,
  type CreateStepFormValues,
} from '../schemas'

function todayInputValue() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Dialog ghi thêm một công đoạn vào nhật ký sản xuất của lô. */
export function AddStepDialog({ batchId }: { batchId: string }) {
  const [open, setOpen] = useState(false)
  const addStep = useAddStep(batchId)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateStepFormValues, unknown, CreateStepFormOutput>({
    resolver: zodResolver(createStepSchema),
    defaultValues: {
      kind: StepKind.WOODBLOCK_CARVING,
      title: '',
      description: '',
      occurredAt: todayInputValue(),
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await addStep.mutateAsync(values)
      toast.success('Đã thêm công đoạn vào nhật ký')
      reset({
        kind: StepKind.WOODBLOCK_CARVING,
        title: '',
        description: '',
        occurredAt: todayInputValue(),
      })
      setOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-4" aria-hidden="true" />
          Thêm công đoạn
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thêm công đoạn sản xuất</DialogTitle>
          <DialogDescription>
            Ghi lại mốc chế tác của lô tranh. Sau khi thêm, bạn có thể tải ảnh minh chứng ngay trên từng công đoạn.
          </DialogDescription>
        </DialogHeader>

        <form id="add-step-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="step-kind" label="Loại công đoạn" error={errors.kind?.message}>
              <select
                id="step-kind"
                {...register('kind')}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                {STEP_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {LABELS[k]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="step-occurred-at" label="Ngày thực hiện" error={errors.occurredAt?.message}>
              <Input id="step-occurred-at" type="date" {...register('occurredAt')} />
            </FormField>
          </div>

          <FormField id="step-title" label="Tiêu đề công đoạn" error={errors.title?.message}>
            <Input
              id="step-title"
              placeholder="VD: Quét điệp 2 lớp trên giấy dó bản rộng"
              {...register('title')}
            />
          </FormField>

          <FormField id="step-description" label="Mô tả chi tiết (tùy chọn)" error={errors.description?.message}>
            <Textarea
              id="step-description"
              rows={3}
              placeholder="Ghi chú về nguyên liệu, kỹ thuật hoặc người thực hiện…"
              {...register('description')}
            />
          </FormField>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={addStep.isPending}
          >
            Huỷ
          </Button>
          <Button type="submit" form="add-step-form" disabled={addStep.isPending}>
            {addStep.isPending ? 'Đang lưu…' : 'Lưu công đoạn'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
