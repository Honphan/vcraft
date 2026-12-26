import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ImagePicker } from './ImagePicker'

const DEFAULT_MAX_FILES = 10

interface ImageUploaderProps {
  onUpload: (files: File[]) => Promise<unknown>
  isUploading?: boolean
  /** Số ảnh tối đa được chọn (mặc định 10). */
  maxFiles?: number
  /** Ghi chú hướng dẫn định dạng/kích thước hiển thị trong vùng chọn ảnh. */
  hint?: string
  fit?: 'cover' | 'contain'
}

/** Chọn ảnh rồi bấm nút để tải lên ngay. */
export function ImageUploader({
  onUpload,
  isUploading,
  maxFiles = DEFAULT_MAX_FILES,
  hint,
  fit = 'cover',
}: ImageUploaderProps) {
  const [files, setFiles] = useState<File[]>([])

  async function handleUpload() {
    await onUpload(files)
    setFiles([])
  }

  return (
    <div className="space-y-3">
      <ImagePicker
        files={files}
        onChange={setFiles}
        maxFiles={Math.max(0, maxFiles)}
        disabled={isUploading}
        hint={hint}
        fit={fit}
      />
      {files.length > 0 && (
        <Button type="button" onClick={handleUpload} disabled={isUploading}>
          {isUploading ? 'Đang tải lên…' : `Tải lên ${files.length} ảnh`}
        </Button>
      )}
    </div>
  )
}
