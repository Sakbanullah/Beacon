import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'

export function NotFoundPage() {
  return (
    <div className="space-y-4">
      <PageHeader breadcrumbs={[{ label: 'Beacon', to: '/' }, { label: 'Not found' }]} title="Page not found" />
      <Card>
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-10 items-center justify-center rounded-full border border-line bg-surface-2 text-faint">
            <Compass className="size-5" />
          </span>
          <h2 className="text-sm font-semibold text-fg">This route does not exist</h2>
          <p className="max-w-sm text-xs leading-relaxed text-muted">
            The page you tried to open is not part of Beacon. Check the address or head back to the overview.
          </p>
          <div className="mt-1 flex gap-2">
            <Link to="/">
              <Button variant="primary">Go to overview</Button>
            </Link>
            <Link to="/services">
              <Button>Browse services</Button>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  )
}
