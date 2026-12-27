import { ImagePlus, X } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'

const MAX_MB = 10
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp']

interface ImagePickerProps {
  files: File[]
  onChange: (files: File[]) => void
  maxFiles: number
  disabled?: boolean
  /** Ghi chú hướng dẫn hiển thị trong vùng chọn ảnh. */
  hint?: string
  fit?: 'cover' | 'contain'
}

/** Chọn, kiểm tra và xem trước ảnh. Không tự tải lên, nơi dùng quyết định khi nào gửi `files`. */
export function ImagePicker({ files, onChange, maxFiles, disabled, hint, fit = 'cover' }: ImagePickerProps) {
  const inputId = useId()
  const [error, setError] = useState<string | null>(null)
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])

  // Thu hồi object URL cũ khi đổi ảnh / rời trang để không rò bộ nhớ
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  function handleSelect(selected: File[]) {
    if (selected.length === 0) return
    if (selected.length > maxFiles) {
      onChange([])
      setError(`Tối đa ${maxFiles} ảnh mỗi lần`)
      return
    }
    const invalid = selected.find((f) => !ACCEPT.includes(f.type) || f.size > MAX_MB * 1024 * 1024)
    if (invalid) {
      onChange([])
      setError(`"${invalid.name}" không hợp lệ (chỉ JPEG/PNG/WebP, tối đa ${MAX_MB}MB)`)
      return
    }
    setError(null)
    onChange(selected)
  }

  return (
    <div className="space-y-3">
      <label
        htmlFor={inputId}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-muted-foreground focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40 hover:bg-muted/50"
      >
        <ImagePlus className="size-6" aria-hidden="true" />
        <span>
          {files.length > 0 ? 'Chọn lại ảnh' : 'Chọn ảnh'} (tối đa {maxFiles} ảnh)
        </span>
        {hint && <span className="text-center text-xs text-muted-foreground">{hint}</span>}
        <input
          id={inputId}
          type="file"
          multiple={maxFiles > 1}
          disabled={maxFiles === 0 || disabled}
          accept={ACCEPT.join(',')}
          className="sr-only"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? [])
            // Xoá giá trị để chọn lại đúng ảnh vừa bỏ vẫn nhận được sự kiện
            e.target.value = ''
            handleSelect(selected)
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {previews.map((src, i) => (
            <li key={src} className="relative">
              <img
                src={src}
                alt={files[i]?.name}
                className={cn(
                  'aspect-square w-full rounded-md',
                  fit === 'contain' ? 'border border-frame-border bg-paper-mat object-contain p-1' : 'object-cover',
                )}
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(files.filter((_, index) => index !== i))}
                aria-label={`Bỏ ảnh ${i + 1}`}
                className="absolute top-1 right-1 flex size-6 cursor-pointer items-center justify-center rounded-full border bg-card text-foreground hover:text-destructive disabled:opacity-50"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
