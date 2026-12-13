import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button.jsx'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-2xs font-medium uppercase tracking-wider text-faint">404</p>
      <h1 className="mt-2 text-lg font-semibold tracking-tight text-fg">Page not found</h1>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        This route is not part of Beacon. Check the address or head back to the overview.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <Link to="/">
          <Button variant="primary">Go to overview</Button>
        </Link>
        <Link to="/services">
          <Button>Browse services</Button>
        </Link>
      </div>
    </div>
  )
}
