import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi, tokenStore, type User } from '../lib/api'
import { AuthContext, type AuthValue } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(tokenStore.get()))

  // Restore the session from a saved token by asking the backend who we are.
  useEffect(() => {
    if (!tokenStore.get()) return
    authApi
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false))
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      login: async (email, password) => {
        const res = await authApi.login({ email, password })
        tokenStore.set(res.token)
        setUser(res.user)
      },
      signOut: () => {
        tokenStore.clear()
        setUser(null)
      },
      markOnboarded: () => setUser((u) => (u ? { ...u, onboarded: true } : u)),
    }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
