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

    // Không gọi dialog.close() trong cleanup của useEffect:
    // HTML <dialog>.close() xếp hàng sự kiện `close` bất đồng bộ, nên trong <StrictMode>
    // (mount → cleanup → remount) sự kiện `close` từ cleanup sẽ bắn sau lần showModal()
    // thứ hai và lập tức kích hoạt onClose khiến hộp thoại tự đóng (như CartDrawer).
    // Khi component unmount thật, phần tử <dialog> rời DOM nên tự thoát top-layer.
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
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
