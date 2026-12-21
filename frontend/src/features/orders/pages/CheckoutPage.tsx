import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ShoppingBag } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/common/PageHeader'
import { useAuthStore } from '@/stores/auth.store'
import { useCartStore } from '@/stores/cart.store'
import { artworksApi } from '@/features/artworks/api'
import { artworkKeys } from '@/features/artworks/hooks'
import { isUuid } from '@/features/rfqs/cartToRfq'
import { formatVnd, imageVariant } from '@/lib/format'
import { getErrorMessage } from '@/lib/api-client'
import { checkoutIssue, MAX_ITEMS, STANDARD_SHIPPING_FEE } from '../checkout'
import { pendingKey, resumeCheckout, placeOrder, discardAttempt } from '../checkout-attempt'
import type { CheckoutInput } from '../api'

export default function CheckoutPage() {
  const user = useAuthStore((s) => s.user)
  return user?.role === 'BUYER' ? <Checkout key={user.id} buyer={user.id} name={user.fullName} /> : null
}

function Checkout({ buyer, name }: { buyer: string; name: string }) {
  const cart = useCartStore((s) => s.items)
  const [attempt, setAttempt] = useState(() => resumeCheckout(buyer))
  const [previous, setPrevious] = useState(() => pendingKey(buyer))
  const items = attempt?.body.items ?? cart
  const ids = items.map((i) => i.artworkId)
  const navigate = useNavigate()
  const client = useQueryClient()
  const [error, setError] = useState('')
  const busy = useRef(false)
  const validIds = ids.length > 0 && ids.length <= MAX_ITEMS && ids.every(isUuid)
  const query = useQuery({
    queryKey: [...artworkKeys.all, 'checkout', ids],
    queryFn: () => artworksApi.byIds(ids),
    enabled: validIds && !attempt,
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: 1,
  })
  const artworks = query.data?.items ?? []
  const issue =
    validIds && query.isFetching
      ? 'Đang kiểm tra giá và tồn kho…'
      : query.isError
        ? getErrorMessage(query.error)
        : checkoutIssue(items, artworks)
  const rows = items.map((i) => ({ ...i, art: artworks.find((a) => a.id === i.artworkId) }))
  const subtotal = rows.reduce((sum, i) => sum + Number(i.art?.displayPrice ?? 0) * i.quantity, 0)
  const mutation = useMutation({
    mutationFn: (body: CheckoutInput) => placeOrder(buyer, body, previous),
    networkMode: 'always',
    retry: false,
    onSuccess: (order) => {
      void client.invalidateQueries({ queryKey: ['orders', buyer] })
      void client.invalidateQueries({ queryKey: artworkKeys.all })
      if (useAuthStore.getState().user?.id !== buyer) return
      toast.success('Đã ghi nhận đơn ' + order.orderCode)
      navigate('/buyer/orders/' + order.id, { replace: true })
    },
    onError: (err) => {
      setError(getErrorMessage(err))
      setAttempt(resumeCheckout(buyer))
      setPrevious(pendingKey(buyer))
      void client.invalidateQueries({ queryKey: artworkKeys.all })
    },
    onSettled: () => {
      busy.current = false
    },
  })
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy.current || (!attempt && (previous || issue))) return
    const form = new FormData(e.currentTarget)
    const field = (key: string) => String(form.get(key) ?? '').trim()
    const body: CheckoutInput = attempt?.body ?? {
      receiverName: field('receiverName'),
      receiverPhone: field('receiverPhone'),
      deliveryAddress: field('deliveryAddress'),
      note: field('note') || undefined,
      paymentMethod: field('paymentMethod') === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'COD',
      items: items.map(({ artworkId, quantity }) => ({ artworkId, quantity })),
    }
    if (!body.receiverName || !body.receiverPhone || !body.deliveryAddress)
      return setError('Vui lòng nhập đủ thông tin nhận hàng.')
    busy.current = true
    setError('')
    mutation.mutate(body)
  }
  async function restart() {
    if (
      !previous ||
      busy.current ||
      !window.confirm(
        'Chỉ bắt đầu lại sau khi đã kiểm tra đơn mua. Nếu đơn trước đã được tạo, đặt lại có thể tạo thêm đơn.',
      )
    )
      return
    try {
      await discardAttempt(buyer, previous)
      setPrevious(null)
      setAttempt(null)
      setError('')
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }
  function edit() {
    useCartStore.getState().openCart()
    navigate('/artworks')
  }
  const saved = attempt?.body
  return (
    <>
      <PageHeader
        title="Xác nhận đặt mua"
        description="Kiểm tra thông tin nhận hàng và các bản tranh trước khi đặt."
      />
      {previous && (
        <div className="mb-5 space-y-2 rounded-xl border bg-muted p-4 text-sm" role="status">
          <p>
            Chưa xác định kết quả lần đặt trước.{' '}
            {saved
              ? 'Gửi lại sẽ dùng đúng thông tin và mã yêu cầu cũ, kể cả khi kho đã thay đổi.'
              : 'Hãy kiểm tra đơn mua hoặc quay về tab đã đặt để gửi lại.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link className="underline" to="/buyer/orders">
              Kiểm tra đơn mua
            </Link>
            <button className="underline" disabled={mutation.isPending} onClick={restart}>
              Tôi đã kiểm tra, bắt đầu lại
            </button>
          </div>
        </div>
      )}
      <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <fieldset disabled={mutation.isPending || !!previous} className="min-w-0 space-y-5">
          <section className="grid gap-4 rounded-xl border bg-card p-5 text-sm">
            <h2 className="text-lg font-semibold">Thông tin nhận hàng</h2>
            <label>
              Họ và tên
              <Input
                autoComplete="name"
                name="receiverName"
                defaultValue={saved?.receiverName ?? name}
                required
                maxLength={160}
              />
            </label>
            <label>
              Số điện thoại
              <Input
                autoComplete="tel"
                type="tel"
                name="receiverPhone"
                defaultValue={saved?.receiverPhone}
                required
                maxLength={30}
              />
            </label>
            <label>
              Địa chỉ giao hàng
              <Textarea
                autoComplete="street-address"
                name="deliveryAddress"
                defaultValue={saved?.deliveryAddress}
                required
                maxLength={400}
              />
            </label>
            <label>
              Ghi chú (không bắt buộc)
              <Textarea name="note" defaultValue={saved?.note} maxLength={1000} />
            </label>
          </section>
          <section className="grid gap-3 rounded-xl border bg-card p-5 text-sm">
            <h2 className="text-lg font-semibold">Phương thức thanh toán</h2>
            {(['COD', 'BANK_TRANSFER'] as const).map((method) => (
              <label
                key={method}
                className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-muted/40"
              >
                <input
                  className="accent-primary"
                  type="radio"
                  name="paymentMethod"
                  value={method}
                  defaultChecked={(saved?.paymentMethod ?? 'COD') === method}
                />
                {method === 'COD' ? 'Thanh toán khi nhận hàng (COD)' : 'Chuyển khoản ngân hàng'}
              </label>
            ))}
          </section>
        </fieldset>
        <section className="grid min-w-0 gap-4 rounded-xl border bg-card p-5 text-sm wrap-anywhere">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ShoppingBag className="size-5" />
            Đơn hàng của bạn
          </h2>
          {!saved && artworks[0]?.workshop?.name && <p>{artworks[0].workshop.name}</p>}
          <ul className="divide-y">
            {rows.map(({ artworkId, quantity, art }) => (
              <li key={artworkId} className="flex flex-wrap items-center gap-3 py-3">
                {art?.coverUrl && (
                  <img
                    alt=""
                    src={imageVariant(art.coverUrl, 'thumb')}
                    className="size-14 rounded-md object-cover"
                  />
                )}
                <div className="min-w-24 flex-1">
                  <p className="font-medium">{art?.title ?? 'Mã tranh ' + artworkId}</p>
                  <p className="text-muted-foreground">
                    {quantity} bản {art && !saved && ' × ' + formatVnd(art.displayPrice)}
                  </p>
                </div>
                {art && !saved && <span>{formatVnd(Number(art.displayPrice) * quantity)}</span>}
              </li>
            ))}
          </ul>
          {!saved && !issue && (
            <>
              <div className="flex justify-between border-t pt-4">
                Tiền tranh<span>{formatVnd(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                Phí giao hàng<span>{formatVnd(STANDARD_SHIPPING_FEE)}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-base font-semibold">
                Tổng dự kiến<span className="text-primary">{formatVnd(subtotal + STANDARD_SHIPPING_FEE)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Giá và tồn kho được kiểm tra lại khi đặt hàng.</p>
            </>
          )}
          {!saved && issue && <p role="status">{issue}</p>}
          {query.isError && !saved && (
            <Button type="button" variant="outline" onClick={() => query.refetch()}>
              Tải lại tranh
            </Button>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button
            size="lg"
            className="h-11"
            disabled={mutation.isPending || (!saved && !!(previous || issue))}
            type="submit"
          >
            {mutation.isPending ? 'Đang gửi…' : previous ? 'Gửi lại yêu cầu' : 'Đặt hàng'}
          </Button>
          {!saved && (
            <Button variant="ghost" disabled={mutation.isPending} type="button" onClick={edit}>
              <ArrowLeft />
              Chỉnh sửa giỏ tranh
            </Button>
          )}
        </section>
      </form>
    </>
  )
}
