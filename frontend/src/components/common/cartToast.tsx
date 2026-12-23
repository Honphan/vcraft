import { Check, X } from 'lucide-react'
import { toast } from 'sonner'

/** Hiển thị popup thông báo đã thêm tranh vào giỏ hàng theo giao diện chuẩn Đông Hồ. */
export function showAddToCartToast(title: string, quantity = 1) {
  return toast.custom(
    (toastId) => (
      <div
        role="status"
        aria-live="polite"
        className="relative flex w-[min(480px,calc(100vw-1.5rem))] items-center gap-3.5 overflow-hidden rounded-[14px] border border-l-0 border-border bg-card py-3.5 pr-4 pl-5 font-sans text-[15px] leading-snug text-foreground shadow-[0_8px_24px_rgba(27,23,22,0.08)]"
      >
        {/* Thanh nhấn xanh chàm chạy dọc mép trái bo tròn */}
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[5px] bg-cham" />

        {/* Vòng tròn dấu tích màu xanh chàm trên nền ngọc nhạt */}
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-cham/25 bg-cham-soft text-cham"
        >
          <Check className="size-[18px]" strokeWidth={2.2} />
        </span>

        {/* Nội dung thông báo một dòng theo bảng màu Đông Hồ */}
        <p className="min-w-0 flex-1 text-foreground">
          Đã thêm{' '}
          <span className="font-[family-name:var(--font-artwork)] text-[16px] font-semibold text-cham">
            “{title}”
          </span>{' '}
          <span className="font-semibold text-primary tabular-nums">(+{quantity})</span>{' '}
          vào giỏ hàng
        </p>

        {/* Nút đóng tối giản */}
        <button
          type="button"
          onClick={() => toast.dismiss(toastId)}
          aria-label="Đóng thông báo"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
        >
          <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    ),
    {
      duration: 4000,
      className: '!w-auto',
    },
  )
}
