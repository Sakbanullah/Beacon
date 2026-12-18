import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { AuthProvider } from './app/AuthContext.jsx'
import { createQueryClient } from './app/queryClient.js'
import { router } from './app/router.jsx'
import { SettingsProvider } from './app/SettingsProvider.jsx'
import { ThemeTransitionProvider } from './app/ThemeTransitionProvider.jsx'
import { ToastProvider } from './app/ToastProvider.jsx'

const queryClient = createQueryClient()

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <ThemeTransitionProvider>
          <ToastProvider>
            <AuthProvider>
              <RouterProvider router={router} />
            </AuthProvider>
          </ToastProvider>
        </ThemeTransitionProvider>
      </SettingsProvider>
    </QueryClientProvider>
  )
}
