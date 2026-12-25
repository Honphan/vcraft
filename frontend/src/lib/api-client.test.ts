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

const jwt = (sub: string, n: number) => `h.${btoa(JSON.stringify({ sub, n }))}.s`

function rejectOnce(status: number) {
  // Trả 401 cho token cũ, 200 cho token hiện tại
  const seen: string[] = []
  api.defaults.adapter = async (config) => {
    const auth = String(config.headers.Authorization)
    seen.push(auth)
    if (auth === `Bearer ${useAuthStore.getState().accessToken}`)
      return { data: 'ok', status: 200, statusText: '', headers: {}, config }
    throw new axios.AxiosError('401', undefined, config, null, {
      data: {}, status, statusText: '', headers: {}, config,
    })
  }
  return seen
}

describe('401 về muộn sau khi token đã được làm mới', () => {
  const adapter = api.defaults.adapter
  afterEach(() => {
    api.defaults.adapter = adapter
  })

  it('gửi lại bằng token mới nếu vẫn là cùng tài khoản', async () => {
    useAuthStore.getState().setSession({ ...session, accessToken: jwt('1', 1) })
    const seen = rejectOnce(401)
    const pending = api.get('/rfqs/mine')
    await Promise.resolve()
    useAuthStore.getState().setSession({ ...session, accessToken: jwt('1', 2) })
    // Request đã gắn token cũ trước khi store đổi
    await expect(pending).resolves.toMatchObject({ data: 'ok' })
    expect(seen.at(-1)).toBe(`Bearer ${jwt('1', 2)}`)
  })

  it('không gửi lại request của tài khoản cũ khi đã đổi tài khoản', async () => {
    useAuthStore.getState().setSession({ ...session, accessToken: jwt('1', 1) })
    rejectOnce(401)
    const pending = api.get('/rfqs/mine')
    await Promise.resolve()
    useAuthStore.getState().setSession({ accessToken: jwt('2', 1), user: { ...session.user, id: '2' } })
    await expect(pending).rejects.toMatchObject({ response: { status: 401 } })
  })
})
