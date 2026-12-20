import { Navigate } from 'react-router-dom'
import { useAuth } from '../app/AuthContext.jsx'

/** Keeps /login accessible to guests and redirects signed-in users home. */
export function RequireGuest({ children }) {
  const { status } = useAuth()
  if (status !== 'authenticated') return children
  return <Navigate to="/" replace />
}
