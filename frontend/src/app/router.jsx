import { createBrowserRouter, Navigate, useRouteError } from 'react-router-dom'
import { RequireAuth } from '../app/RequireAuth.jsx'
import { RequireGuest } from '../app/RequireGuest.jsx'
import { AppLayout } from '../layouts/AppLayout.jsx'
import { OverviewPage } from '../pages/OverviewPage.jsx'
import { ServicesPage } from '../pages/ServicesPage.jsx'
import { ServiceDetailPage } from '../pages/ServiceDetailPage.jsx'
import { IncidentsPage } from '../pages/IncidentsPage.jsx'
import { BugsPage } from '../pages/BugsPage.jsx'
import { HistoryPage } from '../pages/HistoryPage.jsx'
import { EnvironmentsPage } from '../pages/EnvironmentsPage.jsx'
import { SettingsPage } from '../pages/SettingsPage.jsx'
import { NotFoundPage } from '../pages/NotFoundPage.jsx'
import { LoginPage } from '../pages/LoginPage.jsx'
import { ErrorState } from '../components/ui/States.jsx'
import { Button } from '../components/ui/Button.jsx'

function RouteError() {
  const error = useRouteError()
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg p-6">
      <div className="w-full max-w-md rounded-lg border border-line bg-surface p-6">
        <ErrorState title="This page failed to load" error={error} />
        <div className="mt-4 flex justify-center">
          <Button onClick={() => window.location.reload()}>Reload page</Button>
        </div>
      </div>
    </div>
  )
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <RequireGuest><LoginPage /></RequireGuest>,
    errorElement: <RouteError />,
  },
  {
    path: '/',
    element: <RequireAuth><AppLayout /></RequireAuth>,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'dashboard', element: <Navigate to="/" replace /> },
      { path: 'services', element: <ServicesPage /> },
      { path: 'services/new', element: <ServicesPage createOnLoad /> },
      { path: 'services/:id', element: <ServiceDetailPage /> },
      { path: 'incidents', element: <IncidentsPage /> },
      // Compatibility: /bugs is the former bugs-list route.
      { path: 'bugs', element: <Navigate to="/findings" replace /> },
      { path: 'bugs/*', element: <Navigate to="/findings" replace /> },
      { path: 'findings', element: <BugsPage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'environments', element: <EnvironmentsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
