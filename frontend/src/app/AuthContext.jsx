import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authService } from '../services/authService.js'

const AuthContext = createContext(null)

const RECHECK_MS = 60_000
const HTTP_ADAPTER = import.meta.env?.VITE_DATA_ADAPTER === 'http'
const MOCK_SESSION = Object.freeze({ authenticated: true, source: 'mock' })

export function AuthProvider({ children }) {
  const [status, setStatus] = useState(HTTP_ADAPTER ? 'loading' : 'authenticated')
  const [session, setSession] = useState(HTTP_ADAPTER ? null : MOCK_SESSION)
  const [error, setError] = useState(null)

  const refresh = useCallback(async () => {
    try {
      const value = await authService.getSession()
      const authenticated = value?.authenticated === true
      setSession(authenticated ? value : null)
      setStatus(authenticated ? 'authenticated' : 'unauthenticated')
      setError(null)
      return authenticated ? value : null
    } catch (err) {
      setSession(null)
      setStatus('unauthenticated')
      setError(err)
      return null
    }
  }, [])

  useEffect(() => {
    if (!HTTP_ADAPTER) return undefined
    let active = true
    refresh().then((value) => {
      if (!active || !value?.expiresAt) return
      const checkExpiry = () => {
        if (Date.parse(value.expiresAt) <= Date.now()) {
          setSession(null)
          setStatus('unauthenticated')
          setError(new Error('Your session has expired. Please sign in again.'))
        }
      }
      const timer = setInterval(checkExpiry, RECHECK_MS)
      return () => clearInterval(timer)
    })
    return () => {
      active = false
    }
  }, [refresh])

  useEffect(() => {
    const onExpired = () => {
      setSession(null)
      setStatus('unauthenticated')
      setError(new Error('Your session has expired. Please sign in again.'))
    }
    globalThis.window?.addEventListener('beacon:session-expired', onExpired)
    return () => globalThis.window?.removeEventListener('beacon:session-expired', onExpired)
  }, [])

  const login = useCallback(async (password) => {
    setStatus('loading')
    setError(null)
    try {
      await authService.login(password)
      const value = await refresh()
      if (!value) throw new Error('Sign in succeeded but the session could not be loaded.')
      return value
    } catch (err) {
      setStatus('unauthenticated')
      setError(err)
      throw err
    }
  }, [refresh])

  const logout = useCallback(async () => {
    setStatus('loading')
    try {
      await authService.logout()
    } finally {
      setSession(null)
      setStatus('unauthenticated')
      setError(null)
    }
  }, [])

  const value = useMemo(
    () => ({ status, session, error, login, logout, refresh, adapter: HTTP_ADAPTER ? 'http' : 'mock' }),
    [status, session, error, login, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.')
  return ctx
}
