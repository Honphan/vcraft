import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import type { User } from '@/types/api'
import { UserRole } from '@/types/enums'
import { RequireRole } from './RequireRole'

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <p>login page</p> },
      { path: '/buyer', element: <p>buyer home</p> },
      {
        path: '/admin',
        element: <RequireRole roles={[UserRole.ADMIN]} />,
        children: [{ index: true, element: <p>admin area</p> }],
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const fakeUser = (role: UserRole) => ({ id: '1', email: 'x@y.z', fullName: 'X', role }) as User

describe('RequireRole', () => {
  afterEach(() => useAuthStore.getState().clear())

  it('chưa đăng nhập → chuyển về /login kèm redirect', () => {
    const router = renderAt('/admin')
    expect(screen.getByText('login page')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?redirect=%2Fadmin')
  })

  it('sai vai trò → về trang chủ của vai trò đó', () => {
    useAuthStore.setState({ user: fakeUser(UserRole.BUYER) })
    renderAt('/admin')
    expect(screen.getByText('buyer home')).toBeInTheDocument()
  })

  it('đúng vai trò → vào được', () => {
    useAuthStore.setState({ user: fakeUser(UserRole.ADMIN) })
    renderAt('/admin')
    expect(screen.getByText('admin area')).toBeInTheDocument()
  })
})
