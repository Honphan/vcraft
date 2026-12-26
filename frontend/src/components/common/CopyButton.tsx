import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

/** `label` cho trình đọc màn hình biết đang sao chép gì, ví dụ "số tài khoản". */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      // navigator.clipboard không có khi mở web qua http ngoài localhost
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      toast.error('Trình duyệt không cho sao chép, vui lòng chọn và chép tay')
    }
  }

  return (
    <Button type="button" size="sm" variant="outline" aria-label={`Sao chép ${label}`} onClick={() => void copy()}>
      {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Đã chép' : 'Chép'}</span>
    </Button>
  )
}
