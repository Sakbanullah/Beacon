import { RouterProvider } from 'react-router-dom'
import { router } from './app/router.jsx'
import { SettingsProvider } from './app/SettingsProvider.jsx'
import { ToastProvider } from './app/ToastProvider.jsx'

export function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </SettingsProvider>
  )
}
