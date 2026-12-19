import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/context'

// Sends already signed-in users away from login/signup.
export function RequireGuest({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (user) return <Navigate to="/app" replace />
  return <>{children}</>
}

// Protects signed-in-only pages. Users who haven't finished setup are sent to /setup,
// unless this is the setup page itself (`allowUnonboarded`).
export function RequireAuth({
  children,
  allowUnonboarded = false,
}: {
  children: ReactNode
  allowUnonboarded?: boolean
}) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (!user) return <Navigate to="/login" replace />
  if (user.onboarded === false && !allowUnonboarded) return <Navigate to="/setup" replace />
  if (user.onboarded === true && allowUnonboarded) return <Navigate to="/app" replace />
  return <>{children}</>
}

