import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button.jsx'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-2xs font-medium uppercase tracking-wider text-faint">404</p>
      <h1 className="mt-2 text-lg font-semibold tracking-tight text-fg">Page not found</h1>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        This route is not part of Beacon. Check the address or head back to the overview.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <Button variant="primary" onClick={() => navigate('/')}>Go to overview</Button>
        <Button onClick={() => navigate('/services')}>Browse services</Button>
      </div>
    </div>
  )
}
