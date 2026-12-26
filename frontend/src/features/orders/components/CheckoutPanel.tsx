import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Loader2, Send } from 'lucide-react'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { artworkKeys } from '@/features/artworks/hooks'
import type { ResolvedCartItem } from '@/features/rfqs/cartToRfq'
import { getErrorMessage } from '@/lib/api-client'
import { formatVnd } from '@/lib/format'
import { useCartStore, type CartItem } from '@/stores/cart.store'
import type { Order, User } from '@/types/api'
import { PAYMENT_METHOD_LABELS, PaymentMethod } from '@/types/enums'
import { placeOrder } from '../checkout'
import { orderKeys, useOrderPreview } from '../hooks'
import { checkoutSchema, type CheckoutFormValues, type CheckoutInput } from '../schemas'

interface CheckoutPanelProps {
  user: User
  items: ResolvedCartItem[]
  onBack: () => void
  onCreateRfq: (items: CartItem[]) => void
  /** Gọi khi mọi đơn đã được ghi nhận */
  onDone: (orders: Order[]) => void
}

export function CheckoutPanel({ user, items, onBack, onCreateRfq, onDone }: CheckoutPanelProps) {
  const qc = useQueryClient()
  const removeItems = useCartStore((s) => s.removeItems)
  const [placed, setPlaced] = React.useState<Order[]>([])
  const [errors, setErrors] = React.useState<string[]>([])

  const { register, handleSubmit, formState } = useForm<CheckoutFormValues, unknown, CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      receiverName: user.fullName,
      receiverPhone: '',
      deliveryAddress: '',
      note: '',
      paymentMethod: PaymentMethod.COD,
    },
  })
  // Bật ngay khi bấm gửi nên chặn được bấm đúp
  const submitting = formState.isSubmitting

  const cartItems = React.useMemo(
    () => items.map(({ artwork, quantity }) => ({ artworkId: artwork.id, quantity })),
    [items],
  )
  const titles = React.useMemo(
    () => new Map(items.map(({ artwork }) => [artwork.id, artwork.title])),
    [items],
  )
  const preview = useOrderPreview(cartItems, !submitting)

  const line = (item: CartItem) => `${titles.get(item.artworkId) ?? 'Tranh'} × ${item.quantity}`

  async function submit(values: CheckoutInput) {
    setErrors([])
    // Giá hoặc tồn kho có thể đổi trong lúc khách điền form
    const shown = preview.data
    const fresh = await preview.refetch()
    if (fresh.isError || !fresh.data) {
      setErrors([getErrorMessage(fresh.error)])
      return
    }
    if (JSON.stringify(fresh.data) !== JSON.stringify(shown)) {
      setErrors(['Giá hoặc tồn kho vừa thay đổi. Vui lòng xem lại số tiền rồi xác nhận.'])
      return
    }

    const done = [...placed]
    const failed: string[] = []
    for (const group of fresh.data.checkoutGroups) {
      try {
        done.push(await placeOrder(user.id, group, values))
        removeItems(group.items.map((i) => i.artworkId))
      } catch (err) {
        failed.push(`${group.workshopName}: ${getErrorMessage(err)}`)
      }
    }
    setPlaced(done)
    setErrors(failed)
    void qc.invalidateQueries({ queryKey: orderKeys.all })
    void qc.invalidateQueries({ queryKey: artworkKeys.all })
    if (failed.length === 0) onDone(done)
  }

  const groups = preview.data?.checkoutGroups ?? []
  const codOnly = [...new Set(groups.filter((g) => !g.acceptsBankTransfer).map((g) => g.workshopName))]
  const grandTotal = groups.reduce((sum, g) => sum + Number(g.totalAmount), 0)
  const fieldErrors = formState.errors

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {placed.length > 0 && (
          <div role="status" className="rounded-lg border border-cham/30 bg-cham-soft p-3 text-xs">
            <p className="font-semibold">Đã đặt thành công {placed.length} đơn:</p>
            <ul className="mt-1 space-y-0.5">
              {placed.map((o) => (
                <li key={o.id}>
                  {o.workshop.name} · {formatVnd(o.totalAmount)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {errors.length > 0 && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            {placed.length > 0 && <p className="font-semibold">Chưa đặt được:</p>}
            {errors.map((message) => (
              <p key={message}>{message}</p>
            ))}
          </div>
        )}

        {preview.isError ? (
          <div role="alert" className="space-y-3 rounded-lg border border-destructive/30 p-3 text-sm">
            <p>{getErrorMessage(preview.error)}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void preview.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : !preview.data ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Đang kiểm tra giá và tồn kho…
          </p>
        ) : (
          <>
            {groups.map((g) => (
              <section
                key={g.items.map((i) => i.artworkId).join()}
                aria-label={`Đơn của ${g.workshopName}`}
                className="rounded-xl border border-frame-border bg-card p-3.5 text-xs"
              >
                <h2 className="text-sm font-semibold">{g.workshopName}</h2>
                <ul className="mt-1 text-muted-foreground">
                  {g.items.map((i) => (
                    <li key={i.artworkId}>{line(i)}</li>
                  ))}
                </ul>
                <dl className="mt-2 space-y-1 border-t border-border pt-2 tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Tiền tranh</dt>
                    <dd>{formatVnd(g.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Vận chuyển</dt>
                    <dd>{Number(g.shippingFee) === 0 ? 'Miễn phí' : formatVnd(g.shippingFee)}</dd>
                  </div>
                  <div className="flex justify-between font-semibold">
                    <dt>Tổng đơn</dt>
                    <dd className="text-primary">{formatVnd(g.totalAmount)}</dd>
                  </div>
                </dl>
              </section>
            ))}
            {groups.length > 1 && (
              <p className="text-xs text-muted-foreground">
                Tranh của mỗi xưởng được đặt thành một đơn riêng, vận chuyển riêng.
              </p>
            )}

            {preview.data.rfqItems.length > 0 && (
              <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs">
                <p className="font-semibold">Chỉ nhận đặt sỉ, chưa bán lẻ:</p>
                <ul className="mt-1 text-muted-foreground">
                  {preview.data.rfqItems.map((i) => (
                    <li key={i.artworkId}>{line(i)}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => onCreateRfq(preview.data.rfqItems)}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1.5 font-semibold text-primary hover:underline"
                >
                  <Send className="size-3.5" aria-hidden="true" />
                  Tạo yêu cầu báo giá cho các tranh này
                </button>
              </div>
            )}
            {preview.data.unavailable.length > 0 && (
              <div className="flex gap-2 rounded-lg border border-destructive/30 bg-primary-soft p-3 text-xs">
                <AlertTriangle className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Không đủ hàng, sẽ không có trong đơn:</p>
                  <ul className="mt-1">
                    {preview.data.unavailable.map((i) => (
                      <li key={i.artworkId}>{line(i)}</li>
                    ))}
                  </ul>
                  <p className="mt-1 text-muted-foreground">Quay lại giỏ để giảm số lượng.</p>
                </div>
              </div>
            )}

            {groups.length > 0 && (
              <>
                <FormField
                  id="cart-customer-name"
                  label="Họ và tên người nhận"
                  error={fieldErrors.receiverName?.message}
                >
                  <Input
                    id="cart-customer-name"
                    autoComplete="name"
                    aria-invalid={Boolean(fieldErrors.receiverName)}
                    {...register('receiverName')}
                  />
                </FormField>
                <FormField
                  id="cart-customer-phone"
                  label="Số điện thoại"
                  error={fieldErrors.receiverPhone?.message}
                >
                  <Input
                    id="cart-customer-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="0912 345 678"
                    aria-invalid={Boolean(fieldErrors.receiverPhone)}
                    {...register('receiverPhone')}
                  />
                </FormField>
                <FormField
                  id="cart-customer-address"
                  label="Địa chỉ giao tranh"
                  error={fieldErrors.deliveryAddress?.message}
                >
                  <Input
                    id="cart-customer-address"
                    autoComplete="street-address"
                    placeholder="Số nhà, phố/phường, quận/huyện, tỉnh/thành…"
                    aria-invalid={Boolean(fieldErrors.deliveryAddress)}
                    {...register('deliveryAddress')}
                  />
                </FormField>
                <FormField
                  id="cart-customer-notes"
                  label="Ghi chú (không bắt buộc)"
                  error={fieldErrors.note?.message}
                >
                  <Textarea
                    id="cart-customer-notes"
                    rows={2}
                    placeholder="Ví dụ: cuộn trong ống trúc, giao giờ hành chính…"
                    {...register('note')}
                  />
                </FormField>
                <fieldset className="space-y-2 text-sm">
                  <legend className="mb-1 font-medium">Cách thanh toán</legend>
                  {Object.values(PaymentMethod).map((method) => (
                    <label key={method} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        value={method}
                        disabled={method === PaymentMethod.BANK_TRANSFER && codOnly.length > 0}
                        className="accent-primary"
                        {...register('paymentMethod')}
                      />
                      {PAYMENT_METHOD_LABELS[method]}
                    </label>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    {codOnly.length > 0
                      ? `${codOnly.join(', ')} chưa nhận chuyển khoản, vui lòng thanh toán khi nhận hàng.`
                      : 'Nếu chuyển khoản: mã QR và tài khoản của xưởng hiện ngay sau khi đặt mua.'}
                  </p>
                </fieldset>
              </>
            )}
            {groups.length === 0 && (
              <p className="text-sm text-muted-foreground">Không có tranh nào trong giỏ mua lẻ được lúc này.</p>
            )}
          </>
        )}
      </div>

      <div className="space-y-3 border-t border-border bg-card px-5 py-4">
        {groups.length > 0 && (
          <p className="flex items-baseline justify-between text-sm font-semibold">
            Tổng thanh toán
            <span className="font-serif text-lg font-bold text-primary tabular-nums">{formatVnd(grandTotal)}</span>
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="outline" size="sm" onClick={onBack} disabled={submitting}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Quay lại
          </Button>
          {groups.length > 0 && (
            <Button
              type="submit"
              size="lg"
              className="rounded-full px-5"
              disabled={submitting || preview.isFetching || preview.isError}
            >
              {submitting ? 'Đang gửi đơn…' : 'Xác nhận đặt mua'}
            </Button>
          )}
        </div>
      </div>
    </form>
  )
}
