import { useRouteError } from 'react-router-dom'
import { ErrorState } from '../components/ui/States.jsx'
import { Button } from '../components/ui/Button.jsx'

/** Route-level error boundary rendered by the data router. */
export function RouteError() {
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
