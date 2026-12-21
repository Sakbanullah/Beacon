import { createContext, useContext } from 'react'

export const AuthSessionContext = createContext(null)

export function useAuth() {
  const ctx = useContext(AuthSessionContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.')
  return ctx
}
