import { RouterProvider } from 'react-router-dom'
import { router } from './app/router.jsx'
import { SettingsProvider } from './app/SettingsProvider.jsx'
import { ThemeTransitionProvider } from './app/ThemeTransitionProvider.jsx'
import { ToastProvider } from './app/ToastProvider.jsx'

export function App() {
  return (
    <SettingsProvider>
      <ThemeTransitionProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </ThemeTransitionProvider>
    </SettingsProvider>
  )
}
