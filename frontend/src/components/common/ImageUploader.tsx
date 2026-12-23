import { ImagePlus } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'

const DEFAULT_MAX_FILES = 10
const MAX_MB = 10
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp']

interface ImageUploaderProps {
  onUpload: (files: File[]) => Promise<unknown>
  isUploading?: boolean
  /** Số ảnh tối đa được chọn (mặc định 10). */
  maxFiles?: number
  /** Ghi chú hướng dẫn định dạng/kích thước hiển thị trong vùng chọn ảnh. */
  hint?: string
}

/** Chọn nhiều ảnh, xem trước, kiểm tra loại/dung lượng trước khi gửi lên backend. */
export function ImageUploader({
  onUpload,
  isUploading,
  maxFiles = DEFAULT_MAX_FILES,
  hint,
}: ImageUploaderProps) {
  const inputId = useId()
  const limit = Math.max(0, maxFiles)
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState<string | null>(null)
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])

  // Thu hồi object URL cũ khi đổi ảnh / rời trang để không rò bộ nhớ
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews])

  function handleSelect(list: FileList | null) {
    const selected = Array.from(list ?? [])
    if (selected.length > limit) {
      setFiles([])
      setError(`Tối đa ${limit} ảnh mỗi lần`)
      return
    }
    const invalid = selected.find((f) => !ACCEPT.includes(f.type) || f.size > MAX_MB * 1024 * 1024)
    if (invalid) {
      setFiles([])
      setError(`"${invalid.name}" không hợp lệ (chỉ JPEG/PNG/WebP, tối đa ${MAX_MB}MB)`)
      return
    }
    setError(null)
    setFiles(selected)
  }

  async function handleUpload() {
    await onUpload(files)
    setFiles([])
  }

  return (
    <div className="space-y-3">
      <label
        htmlFor={inputId}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-muted-foreground hover:bg-muted/50"
      >
        <ImagePlus className="size-6" aria-hidden="true" />
        <span>Chọn ảnh (tối đa {limit} ảnh)</span>
        {hint && <span className="text-center text-xs text-muted-foreground">{hint}</span>}
        <input
          id={inputId}
          type="file"
          multiple={limit > 1}
          disabled={limit === 0 || isUploading}
          accept={ACCEPT.join(',')}
          className="sr-only"
          onChange={(e) => handleSelect(e.target.files)}
        />
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {previews.length > 0 && (
        <>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {previews.map((src, i) => (
              <img key={src} src={src} alt={files[i]?.name} className="aspect-square rounded-md object-cover" />
            ))}
          </div>
          <Button type="button" onClick={handleUpload} disabled={isUploading}>
            {isUploading ? 'Đang tải lên…' : `Tải lên ${files.length} ảnh`}
          </Button>
        </>
      )}
    </div>
  )
}
