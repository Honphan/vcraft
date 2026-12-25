import { zodResolver } from '@hookform/resolvers/zod'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Layers, PackageCheck } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { SHOWCASE_ARTWORKS, getArtworkCoverUrl } from '@/data/dongHoShowcase'
import { useArtworksByIds } from '@/features/artworks/hooks'
import {
  buildCombinedRfqDraft,
  buildPerItemRfqDrafts,
  isUuid,
  parseCartRfqItems,
  type ResolvedCartItem,
} from '@/features/rfqs/cartToRfq'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd, imageVariant } from '@/lib/format'
import { useCartStore } from '@/stores/cart.store'
import type { Artwork } from '@/types/api'
import { useCreateRfq } from '../hooks'
import { rfqSchema, type RfqFormValues, type RfqInput } from '../schemas'

type RfqSubmitMode = 'combined' | 'split'

export default function RfqCreatePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const create = useCreateRfq()
  const removeItems = useCartStore((s) => s.removeItems)

  const requestedItems = React.useMemo(() => parseCartRfqItems(params), [params])
  const uuidIds = React.useMemo(
    () => requestedItems.map((entry) => entry.artworkId).filter((id) => isUuid(id)),
    [requestedItems],
  )
  const artworksQuery = useArtworksByIds(uuidIds)

  const resolvedItems = React.useMemo<ResolvedCartItem[]>(() => {
    const liveMap = new Map<string, Artwork>()
    for (const item of artworksQuery.data?.items ?? []) {
      liveMap.set(item.id, item)
    }
    const showcaseMap = new Map<string, Artwork>()
    for (const item of SHOWCASE_ARTWORKS) {
      showcaseMap.set(item.id, item)
    }

    const out: ResolvedCartItem[] = []
    for (const entry of requestedItems) {
      const artwork = liveMap.get(entry.artworkId) ?? showcaseMap.get(entry.artworkId)
      if (artwork) {
        out.push({ artwork, quantity: entry.quantity })
      }
    }
    return out
  }, [requestedItems, artworksQuery.data])

  const initialDraft = React.useMemo(() => buildCombinedRfqDraft(resolvedItems), [resolvedItems])
  const [submitMode, setSubmitMode] = React.useState<RfqSubmitMode>('combined')
  const [isSplitting, setIsSplitting] = React.useState(false)

  const {
    register,
    handleSubmit,
    getValues,
    setError,
    clearErrors,
    reset,
    formState: { errors, isDirty },
  } = useForm<RfqFormValues, unknown, RfqInput>({
    resolver: zodResolver(rfqSchema),
    defaultValues: {
      title: initialDraft.title,
      description: initialDraft.description,
      quantity: initialDraft.quantity,
      artworkId: initialDraft.artworkId,
      requiredDate: '',
      deliveryAddress: '',
    },
  })

  // Đồng bộ giá trị gợi ý ban đầu khi tải xong thông tin tranh từ API (nếu người dùng chưa sửa form)
  const appliedSeedRef = React.useRef('')
  React.useEffect(() => {
    const seedKey = `${initialDraft.title}|${initialDraft.quantity}|${initialDraft.artworkId ?? ''}`
    if (!isDirty && resolvedItems.length > 0 && appliedSeedRef.current !== seedKey) {
      appliedSeedRef.current = seedKey
      reset({
        title: initialDraft.title,
        description: initialDraft.description,
        quantity: initialDraft.quantity,
        artworkId: initialDraft.artworkId,
        requiredDate: '',
        deliveryAddress: '',
      })
    }
  }, [initialDraft, isDirty, reset, resolvedItems.length])

  const clearSubmittedFromCart = () => {
    if (requestedItems.length > 0) {
      removeItems(requestedItems.map((entry) => entry.artworkId))
    }
  }

  const handleSplitSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearErrors()
    const [notes, requiredDate, deliveryAddress] = getValues([
      'description',
      'requiredDate',
      'deliveryAddress',
    ])
    const drafts = buildPerItemRfqDrafts(resolvedItems, {
      requiredDate,
      deliveryAddress,
      notes,
    })

    for (const draft of drafts) {
      const check = rfqSchema.safeParse(draft)
      if (!check.success) {
        const firstIssue = check.error.issues[0]
        const field = firstIssue?.path[0]
        if (field === 'requiredDate' || field === 'deliveryAddress' || field === 'description') {
          setError(field, { message: firstIssue.message })
        } else {
          toast.error(firstIssue?.message ?? 'Dữ liệu yêu cầu báo giá chưa hợp lệ')
        }
        return
      }
    }

    setIsSplitting(true)
    try {
      for (const draft of drafts) {
        await create.mutateAsync(draft)
      }
      clearSubmittedFromCart()
      toast.success(`Đã tạo ${drafts.length} yêu cầu báo giá riêng theo từng mẫu tranh`)
      navigate('/buyer')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setIsSplitting(false)
    }
  }

  const onCombinedSubmit = handleSubmit(async (values) => {
    try {
      const rfq = await create.mutateAsync({
        ...values,
        artworkId: isUuid(values.artworkId) ? values.artworkId : undefined,
        requiredDate: values.requiredDate || undefined,
      })
      clearSubmittedFromCart()
      toast.success('Đã lưu nháp yêu cầu báo giá')
      navigate(`/buyer/rfqs/${rfq.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  })

  const isSplitMode = resolvedItems.length > 1 && submitMode === 'split'
  const totalSamples = resolvedItems.reduce((sum, entry) => sum + entry.quantity, 0)

  return (
    <>
      <PageHeader
        title="Tạo yêu cầu báo giá"
        description="Ví dụ: 5.000 bức tranh Gà mái in logo trường, cần trong 1 tháng"
      />

      {resolvedItems.length > 0 && (
        <section
          aria-label="Mẫu tranh đã chọn từ giỏ"
          className="mb-6 max-w-2xl rounded-xl border border-frame-border bg-card p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-serif text-base font-semibold text-foreground">
              <PackageCheck className="size-4 text-primary" aria-hidden="true" />
              Đã chọn {resolvedItems.length} mẫu tranh ({totalSamples} bản)
            </h2>
            <Link to="/artworks" className="text-xs font-medium text-primary hover:underline">
              + Chọn thêm tranh
            </Link>
          </div>

          <ul className="mt-3 divide-y divide-border/70 text-sm">
            {resolvedItems.map(({ artwork, quantity }) => {
              const coverSrc =
                imageVariant(artwork.coverUrl, 'thumb') ?? getArtworkCoverUrl(artwork)
              return (
                <li key={artwork.id} className="flex items-center gap-3 py-2.5">
                  <img
                    src={coverSrc}
                    alt={artwork.title}
                    width={48}
                    height={36}
                    className="h-9 w-12 shrink-0 rounded border border-frame-border bg-paper-mat object-contain p-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{artwork.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {artwork.workshop?.name ?? 'Làng tranh Đông Hồ'} · {formatVnd(artwork.displayPrice)}/bản
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-primary tabular-nums">
                    × {quantity}
                  </span>
                </li>
              )
            })}
          </ul>

          {resolvedItems.length > 1 && (
            <fieldset className="mt-4 space-y-2 border-t border-border pt-3.5">
              <legend className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Layers className="size-3.5 text-primary" aria-hidden="true" />
                Cách tạo yêu cầu báo giá
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-background p-3 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                  <input
                    type="radio"
                    name="rfqMode"
                    value="combined"
                    checked={submitMode === 'combined'}
                    onChange={() => setSubmitMode('combined')}
                    className="mt-0.5 accent-primary"
                  />
                  <span>
                    <strong className="block text-foreground">Gộp thành 1 RFQ chung</strong>
                    <span className="text-muted-foreground">
                      Đủ {resolvedItems.length} mẫu tranh trong phần mô tả
                    </span>
                  </span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-background p-3 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                  <input
                    type="radio"
                    name="rfqMode"
                    value="split"
                    checked={submitMode === 'split'}
                    onChange={() => setSubmitMode('split')}
                    className="mt-0.5 accent-primary"
                  />
                  <span>
                    <strong className="block text-foreground">
                      Tách thành {resolvedItems.length} RFQ riêng
                    </strong>
                    <span className="text-muted-foreground">
                      Mỗi mẫu tranh gắn đúng artworkId &amp; số lượng
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>
          )}
        </section>
      )}

      <form
        onSubmit={isSplitMode ? handleSplitSubmit : onCombinedSubmit}
        className="grid max-w-2xl gap-4"
        noValidate
      >
        {!isSplitMode && (
          <FormField id="title" label="Tiêu đề" error={errors.title?.message}>
            <Input id="title" {...register('title')} />
          </FormField>
        )}
        <FormField
          id="description"
          label={isSplitMode ? 'Ghi chú chung áp dụng cho cả bộ RFQ' : 'Mô tả chi tiết'}
          error={errors.description?.message}
        >
          <Textarea id="description" rows={5} {...register('description')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          {!isSplitMode && (
            <FormField id="quantity" label="Số lượng" error={errors.quantity?.message}>
              <Input
                id="quantity"
                type="number"
                min={1}
                inputMode="numeric"
                {...register('quantity')}
              />
            </FormField>
          )}
          <FormField id="requiredDate" label="Cần hàng trước ngày" error={errors.requiredDate?.message}>
            <Input id="requiredDate" type="date" {...register('requiredDate')} />
          </FormField>
        </div>
        <FormField id="deliveryAddress" label="Địa chỉ giao hàng" error={errors.deliveryAddress?.message}>
          <Input id="deliveryAddress" autoComplete="street-address" {...register('deliveryAddress')} />
        </FormField>
        <div>
          <Button type="submit" disabled={create.isPending || isSplitting}>
            {isSplitMode ? `Tạo ${resolvedItems.length} nháp RFQ` : 'Lưu nháp'}
          </Button>
        </div>
      </form>
    </>
  )
}
