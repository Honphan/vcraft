import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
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
import { useMyArtworks } from '@/features/artworks/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { getErrorMessage } from '@/lib/api-client'
import { useCreateBatch } from '../hooks'
import {
  createBatchSchema,
  type CreateBatchFormOutput,
  type CreateBatchFormValues,
} from '../schemas'

/** Dialog tạo lô sản xuất mới cho một tác phẩm của xưởng. */
export function CreateBatchDialog() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim(), 300)
  const artworks = useMyArtworks({ limit: 50, q: q || undefined }, { enabled: open })
  const create = useCreateBatch()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateBatchFormValues, unknown, CreateBatchFormOutput>({
    resolver: zodResolver(createBatchSchema),
    defaultValues: {
      artworkId: '',
      quantity: 10,
      batchCode: '',
      publicVisible: true,
    },
  })

  const artworkList = artworks.data?.items ?? []
  const hasArtworks = artworkList.length > 0
  const showSearch = Boolean(q) || (artworks.data?.meta.totalPages ?? 1) > 1

  const onSubmit = handleSubmit(async (values) => {
    try {
      const created = await create.mutateAsync(values)
      toast.success(`Đã tạo lô ${created.batchCode}`)
      reset()
      setOpen(false)
      navigate(`/artisan/batches/${created.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" aria-hidden="true" />
          Tạo lô mới
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tạo lô sản xuất mới</DialogTitle>
          <DialogDescription>
            Chọn tác phẩm và số lượng in. Hệ thống sẽ cấp mã QR dùng chung để truy xuất nguồn gốc lô tranh.
          </DialogDescription>
        </DialogHeader>

        {artworks.isSuccess && !hasArtworks && !q ? (
          <div className="space-y-4 py-2 text-sm text-muted-foreground">
            <p>Xưởng chưa có tác phẩm nào. Hãy tạo ít nhất một tác phẩm trước khi mở lô sản xuất.</p>
            <Button asChild size="sm">
              <Link to="/artisan/artworks/new" onClick={() => setOpen(false)}>
                Thêm tác phẩm đầu tiên
              </Link>
            </Button>
          </div>
        ) : (
          <form id="create-batch-form" onSubmit={onSubmit} className="grid gap-4" noValidate>
            {showSearch && (
              <Input
                type="search"
                aria-label="Lọc danh sách tác phẩm"
                placeholder="Gõ tên tranh để lọc danh sách…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            )}
            <FormField id="batch-artwork" label="Tác phẩm" error={errors.artworkId?.message}>
              <select
                id="batch-artwork"
                disabled={artworks.isLoading}
                {...register('artworkId')}
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <option value="">
                  {artworks.isLoading ? 'Đang tải danh sách tác phẩm…' : '-- Chọn tác phẩm --'}
                </option>
                {artworkList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="batch-quantity" label="Số lượng bản in" error={errors.quantity?.message}>
                <Input
                  id="batch-quantity"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  {...register('quantity')}
                />
              </FormField>

              <FormField
                id="batch-code"
                label="Mã lô (tùy chọn)"
                hint="Để trống để hệ thống tự sinh"
                error={errors.batchCode?.message}
              >
                <Input
                  id="batch-code"
                  placeholder="VD: DH-20261221-01"
                  autoCapitalize="characters"
                  {...register('batchCode')}
                />
              </FormField>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('publicVisible')} className="accent-primary" />
              Công khai trang truy xuất QR cho khách quét
            </label>
          </form>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={create.isPending}
          >
            Huỷ
          </Button>
          <Button
            type="submit"
            form="create-batch-form"
            disabled={create.isPending || artworks.isLoading || !hasArtworks}
          >
            {create.isPending ? 'Đang tạo…' : 'Tạo lô sản xuất'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
