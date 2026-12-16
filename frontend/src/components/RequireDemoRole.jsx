import { Navigate, useLocation } from 'react-router-dom'
import { useDemoAuth } from '../auth/DemoAuthContext'

export default function RequireDemoRole({ role, children }) {
  const { role: activeRole } = useDemoAuth()
  const location = useLocation()
  if (activeRole === role) return children
  const next = `${location.pathname}${location.search}`
  return <Navigate to={`/login?role=${role}&next=${encodeURIComponent(next)}`} replace />
}
