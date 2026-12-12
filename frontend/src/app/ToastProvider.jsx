import { ToastContext } from './ToastContext.js'
import { useToastState } from '../hooks/useToasts.js'
import { Toaster } from '../components/ui/Toaster.jsx'

export function ToastProvider({ children }) {
  const { toasts, api } = useToastState()
  return (
    <ToastContext.Provider value={api}>
      {children}
      <Toaster toasts={toasts} onDismiss={api.dismiss} />
    </ToastContext.Provider>
  )
}
