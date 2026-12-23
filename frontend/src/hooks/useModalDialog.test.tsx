import * as React from 'react'
import { render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useModalDialog } from './useModalDialog'

function ModalFixture({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = React.useRef<HTMLDialogElement>(null)
  useModalDialog(ref, open, true)
  return (
    <dialog ref={ref} aria-label="Hộp thoại thử nghiệm" onClose={onClose}>
      Nội dung hộp thoại
    </dialog>
  )
}

describe('useModalDialog', () => {
  const originalShowModal = HTMLDialogElement.prototype.showModal
  const originalClose = HTMLDialogElement.prototype.close

  let showModalSpy: ReturnType<typeof vi.fn>
  let closeSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    showModalSpy = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    // Mô phỏng đúng đặc tả HTML <dialog>.close(): gỡ thuộc tính open đồng bộ
    // và xếp hàng sự kiện `close` bất đồng bộ trong macrotask kế tiếp.
    closeSpy = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      window.setTimeout(() => {
        this.dispatchEvent(new Event('close'))
      }, 0)
    })

    HTMLDialogElement.prototype.showModal = showModalSpy as unknown as () => void
    HTMLDialogElement.prototype.close = closeSpy as unknown as () => void
  })

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = originalShowModal
    HTMLDialogElement.prototype.close = originalClose
  })

  it('giữ nguyên hộp thoại đang mở trong React.StrictMode khi mount với open=true', async () => {
    const onClose = vi.fn()
    const { container } = render(
      <React.StrictMode>
        <ModalFixture open={true} onClose={onClose} />
      </React.StrictMode>,
    )

    // Chờ macrotask chạy xong để chắc chắn không có sự kiện `close` trễ nào bắn ra
    await new Promise((resolve) => window.setTimeout(resolve, 25))

    const dialog = container.querySelector('dialog')
    expect(dialog).not.toBeNull()
    expect(dialog?.open).toBe(true)
    expect(showModalSpy).toHaveBeenCalledTimes(1)
    expect(closeSpy).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('đóng hộp thoại đúng cách khi prop open chuyển từ true sang false', async () => {
    const onClose = vi.fn()
    const { container, rerender } = render(
      <React.StrictMode>
        <ModalFixture open={true} onClose={onClose} />
      </React.StrictMode>,
    )

    const dialog = container.querySelector('dialog')
    expect(dialog?.open).toBe(true)

    rerender(
      <React.StrictMode>
        <ModalFixture open={false} onClose={onClose} />
      </React.StrictMode>,
    )

    expect(closeSpy).toHaveBeenCalledTimes(1)
    expect(dialog?.open).toBe(false)
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })
})
