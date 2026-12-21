import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../app/AuthSessionContext.js'

export function RequireAuth({ children }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg" role="status" aria-live="polite">
        <p className="text-xs text-muted">Loading Beacon…</p>
      </div>
    )
  }
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  return children
}
