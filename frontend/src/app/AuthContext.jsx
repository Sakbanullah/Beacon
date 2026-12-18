import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { authService } from '../services/authService.js'

const AuthContext = createContext(null)

const RECHECK_MS = 60_000

function expireSession(setSession, setStatus, setError, clearExpiryTimer, message = 'Your session has expired. Please sign in again.') {
  clearExpiryTimer()
  setSession(null)
  setStatus('unauthenticated')
  setError(new Error(message))
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('loading')
  const [session, setSession] = useState(null)
  const [error, setError] = useState(null)
  const expiryTimer = useRef(null)

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimer.current) clearInterval(expiryTimer.current)
    expiryTimer.current = null
  }, [])

  const startExpiryTimer = useCallback((value) => {
    clearExpiryTimer()
    if (!value?.expiresAt) return
    expiryTimer.current = setInterval(() => {
      if (Date.parse(value.expiresAt) <= Date.now()) {
        queryClient.clear()
        expireSession(setSession, setStatus, setError, clearExpiryTimer)
      }
    }, RECHECK_MS)
  }, [clearExpiryTimer, queryClient])

  const refresh = useCallback(async () => {
    try {
      const value = await authService.getSession()
      const authenticated = value?.authenticated === true
      const nextSession = authenticated ? value : null
      setSession(nextSession)
      setStatus(authenticated ? 'authenticated' : 'unauthenticated')
      setError(null)
      startExpiryTimer(nextSession)
      return nextSession
    } catch (err) {
      clearExpiryTimer()
      queryClient.clear()
      setSession(null)
      setStatus('unauthenticated')
      setError(err)
      return null
    }
  }, [clearExpiryTimer, queryClient, startExpiryTimer])

  useEffect(() => {
    let active = true
    refresh().then((value) => {
      if (!active) clearExpiryTimer()
      return value
    })
    return () => {
      active = false
      clearExpiryTimer()
    }
  }, [clearExpiryTimer, refresh])

  useEffect(() => {
    const onExpired = () => {
      queryClient.clear()
      expireSession(setSession, setStatus, setError, clearExpiryTimer)
    }
    globalThis.window?.addEventListener('beacon:session-expired', onExpired)
    return () => globalThis.window?.removeEventListener('beacon:session-expired', onExpired)
  }, [clearExpiryTimer, queryClient])

  const login = useCallback(async (password) => {
    setStatus('loading')
    setError(null)
    try {
      await authService.login(password)
      const value = await refresh()
      if (!value) throw new Error('Sign in succeeded but the session could not be loaded.')
      return value
    } catch (err) {
      clearExpiryTimer()
      queryClient.clear()
      setSession(null)
      setStatus('unauthenticated')
      setError(err)
      throw err
    }
  }, [clearExpiryTimer, queryClient, refresh])

  const logout = useCallback(async () => {
    clearExpiryTimer()
    queryClient.clear()
    setStatus('loading')
    try {
      await authService.logout()
    } catch {
      // Local logout must finish even if the backend session/CSRF is already invalid.
    } finally {
      queryClient.clear()
      setSession(null)
      setStatus('unauthenticated')
      setError(null)
    }
  }, [clearExpiryTimer, queryClient])

  const value = useMemo(
    () => ({ status, session, error, login, logout, refresh, adapter: 'http' }),
    [status, session, error, login, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.')
  return ctx
}
