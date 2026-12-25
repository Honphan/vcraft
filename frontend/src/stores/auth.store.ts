import { create } from 'zustand'
import type { User } from '@/types/api'

export type Session = { user: User; accessToken: string }
interface AuthState {
  user: User | null
  accessToken: string | null
  setSession: (session: Session) => void
  setUser: (user: User) => void
  clear: () => void
}

// Chỉ ghi dấu hiệu có phiên để khôi phục sau khi tải lại trang.
export const sessionMarker = 'vcraft-session'
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  setSession: ({ user, accessToken }) => {
    localStorage.setItem(sessionMarker, '1')
    set({ user, accessToken })
  },
  setUser: (user) => set({ user }),
  clear: () => {
    localStorage.removeItem(sessionMarker)
    set({ user: null, accessToken: null })
  },
}))
