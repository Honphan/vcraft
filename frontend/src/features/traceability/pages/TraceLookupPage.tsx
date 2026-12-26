import { QrCode, Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { usePageTitle } from '@/hooks/usePageTitle'

/** Nhập mã lô bằng tay khi không quét được mã QR. */
export default function TraceLookupPage() {
  usePageTitle('Truy xuất nguồn gốc')
  const navigate = useNavigate()
  const [batchCode, setBatchCode] = useState('')

  return (
    <div className="mx-auto max-w-xl px-5 py-16 sm:py-24">
      <h1 id="main-content" tabIndex={-1} className="font-serif text-3xl font-semibold">
        Truy xuất nguồn gốc tranh
      </h1>
      <p className="mt-3 text-muted-foreground">
        Quét mã QR in kèm tranh, hoặc nhập mã lô ghi dưới mã QR để xem nhật ký sản xuất.
      </p>
      <form
        className="mt-8 space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          const code = batchCode.trim().toUpperCase()
          if (code) navigate(`/trace/${encodeURIComponent(code)}`)
        }}
      >
        <label htmlFor="trace-code" className="flex items-center gap-2 text-sm font-medium">
          <QrCode className="size-4 text-primary" aria-hidden="true" />
          Mã lô
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            id="trace-code"
            autoComplete="off"
            spellCheck={false}
            placeholder="Ví dụ: DH-2026-001"
            value={batchCode}
            onChange={(e) => setBatchCode(e.target.value)}
          />
          <Button type="submit" disabled={!batchCode.trim()}>
            <Search className="size-4" aria-hidden="true" />
            Tra cứu
          </Button>
        </div>
      </form>
    </div>
  )
}
