import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../app/AuthSessionContext.js'
import { safeRedirectPath } from '../lib/navigation.js'

/** Keeps /login accessible to guests and redirects signed-in users to where they came from. */
export function RequireGuest({ children }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status !== 'authenticated') return children
  return <Navigate to={safeRedirectPath(location.state?.from)} replace />
}
