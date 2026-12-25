import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { authApi } from '../services/authApi'
import type { UserDto } from '../types'

interface AuthState {
  user: UserDto | null
  token: string | null
  isLoading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<UserDto>
  logout: () => void
}

function clearUserStorage(userId: string | number | undefined) {
  if (typeof localStorage === 'undefined') return
  if (userId !== undefined) {
    const prefix = `brainwrought:${userId}:`
    const userKeys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
        .filter((key): key is string => key !== null && key.startsWith(prefix))
    userKeys.forEach((key) => localStorage.removeItem(key))
  }
  ;['brainwrought.documents.v1', 'brainwrought.conversations.v1', 'brainwrought.active-conversation.v1']
      .forEach((key) => localStorage.removeItem(key))
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
          user: null,
          token: null,
          isLoading: false,
          login: async (username, password) => {
            set({ isLoading: true })
            try {
              const response = await authApi.login(username, password)
              set({ user: response.user, token: response.accessToken })
            } finally {
              set({ isLoading: false })
            }
          },
          register: async (username, email, password) => {
            set({ isLoading: true })
            try {
              return await authApi.register(username, email, password)
            } finally {
              set({ isLoading: false })
            }
          },
          logout: () => {
            const userId = get().user?.id
            clearUserStorage(userId)
            set({ user: null, token: null, isLoading: false })
            if (typeof window !== 'undefined') window.dispatchEvent(new Event('brainwrought:logout'))
          },
        }),
        {
          name: 'brainwrought-auth',
          storage: createJSONStorage(() => localStorage),
          partialize: ({ user, token }) => ({ user, token }),
        }
    )
)