import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Field, Input } from '../components/ui/Form.jsx'
import { useAuth } from '../app/AuthSessionContext.js'
import { safeRedirectPath } from '../lib/navigation.js'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await login(password, remember)
      setPassword('')
      navigate(safeRedirectPath(location.state?.from), { replace: true })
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

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label="Password" htmlFor="login-password" required error={error?.message}>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              invalid={Boolean(error)}
              disabled={submitting}
              required
            />
          </Field>
          <label htmlFor="login-remember" className="flex items-center gap-2 text-xs text-muted">
            <input
              id="login-remember"
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              disabled={submitting}
              className="size-3.5 rounded border-line-strong bg-surface accent-accent"
            />
            Remember me for 7 days
          </label>
          <Button type="submit" variant="primary" loading={submitting} disabled={!password || submitting}>
            Sign in
          </Button>
        </form>
      </Card>
    </div>
  )
}
