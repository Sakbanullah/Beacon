import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { AlertTriangle, Lock } from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Field, Input } from '../components/ui/Form.jsx'
import { useAuth } from '../app/AuthContext.jsx'

export function LoginPage() {
  const { status, login } = useAuth()
  const location = useLocation()
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated') {
    return <Navigate to={location.state?.from ?? '/'} replace />
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await login(password)
      setPassword('')
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg p-6">
      <Card className="w-full max-w-sm p-6">
        <div className="mb-6 flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded border border-accent/30 bg-accent/10 text-accent">
            <Lock className="size-4" aria-hidden />
          </span>
          <div>
            <h1 className="text-[15px] font-semibold text-fg">Sign in to Beacon</h1>
            <p className="text-xs text-muted">Owner access only</p>
          </div>
        </div>

        {status === 'loading' && (
          <p className="mb-4 text-xs text-muted" role="status">Checking your session…</p>
        )}

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label="Password" htmlFor="login-password" required error={error?.message}>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              invalid={Boolean(error)}
              disabled={submitting || status === 'loading'}
              required
            />
          </Field>
          {error && (
            <p className="flex items-center gap-1.5 text-xs text-crit" role="alert">
              <AlertTriangle className="size-3.5" aria-hidden />
              {error.message}
            </p>
          )}
          <Button type="submit" variant="primary" loading={submitting || status === 'loading'} disabled={!password}>
            Sign in
          </Button>
        </form>
      </Card>
    </div>
  )
}
