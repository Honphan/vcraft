import * as React from 'react'

/**
 * Đồng bộ trạng thái mở/đóng cho phần tử <dialog> bản địa bằng showModal()/close()
 * và bổ sung fallback click ra ngoài vùng hộp thoại khi trình duyệt chưa hỗ trợ `closedby`.
 */
export function useModalDialog(
  dialogRef: React.RefObject<HTMLDialogElement | null>,
  open: boolean,
  enableLightDismissFallback = true,
): void {
  React.useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
    return () => {
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [dialogRef, open])

  React.useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !enableLightDismissFallback) return
    if ('closedBy' in HTMLDialogElement.prototype) return

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect()
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
    }

    let pressedOutside = false
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close()
      }
      pressedOutside = false
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [dialogRef, enableLightDismissFallback])
}
