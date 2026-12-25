import type { ReactElement } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { showAddToCartToast } from './cartToast'

describe('showAddToCartToast', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('hiển thị đúng tên tranh, số lượng (+n) và cho phép đóng thông báo', () => {
    let rendered: ReactElement | null = null
    const customSpy = vi.spyOn(toast, 'custom').mockImplementation((jsx) => {
      rendered = jsx('toast-cart-1')
      return 'toast-cart-1'
    })
    const dismissSpy = vi.spyOn(toast, 'dismiss').mockImplementation(() => 'toast-cart-1')

    showAddToCartToast('Lợn đàn', 1)

    expect(customSpy).toHaveBeenCalledTimes(1)
    expect(rendered).not.toBeNull()

    render(rendered!)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Đã thêm “Lợn đàn” (+1) vào giỏ hàng')
    expect(screen.getByText('“Lợn đàn”')).toHaveClass('text-cham')
    expect(screen.getByText('(+1)')).toHaveClass('text-primary')

    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }))
    expect(dismissSpy).toHaveBeenCalledWith('toast-cart-1')
  })
})
