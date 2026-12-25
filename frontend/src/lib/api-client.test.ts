import axios from 'axios'
import { sessionMarker, useAuthStore, type Session } from '@/stores/auth.store'
import { api, API_URL, restoreSession } from './api-client'
import { authApi } from '@/features/auth/api'

const session: Session = {
  accessToken: 'in-memory',
  user: {
    id: '1',
    email: 'buyer@example.org',
    fullName: 'Buyer',
    role: 'BUYER',
    status: 'ACTIVE',
    mustChangePassword: false,
    createdAt: '',
    updatedAt: '',
  },
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.getState().clear()
})

it('xóa dữ liệu phiên cũ và không lưu token vào localStorage', async () => {
  localStorage.setItem('vcraft-auth', 'old-token')
  const refresh = vi.spyOn(axios, 'post')
  expect(await restoreSession()).toBeNull()
  expect(refresh).not.toHaveBeenCalled()
  useAuthStore.getState().setSession(session)
  expect(localStorage.getItem('vcraft-auth')).toBeNull()
  expect(localStorage.getItem(sessionMarker)).toBe('1')
  expect(JSON.stringify(localStorage)).not.toContain(session.accessToken)
})

it('chỉ gọi refresh một lần cho các yêu cầu đồng thời và sử dụng cookie', async () => {
  localStorage.setItem(sessionMarker, '1')
  const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: session })
  await Promise.all([restoreSession(), restoreSession()])
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(refresh).toHaveBeenCalledWith(
    API_URL + '/auth/refresh',
    {},
    expect.objectContaining({
      withCredentials: true,
      headers: { 'X-Vcraft-Session': '1' },
    }),
  )
  expect(useAuthStore.getState().accessToken).toBe(session.accessToken)
  expect(api.defaults.withCredentials).toBe(true)
  const logout = vi.spyOn(api, 'post').mockResolvedValue({})
  await authApi.logout()
  expect(logout).toHaveBeenCalledWith('/auth/logout', {}, { headers: { 'X-Vcraft-Session': '1' } })
})
