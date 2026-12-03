import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { DEMO_ROLES, DEMO_TOKEN, isDemoSession, startDemo } from '../lib/demo'
import type { UserRole } from '../lib/types'

// Floating bar shown on every screen during a demo session: says it's sample
// data, switches between roles, and exits.
export default function DemoBanner() {
  const { user, login } = useAuth()
  const navigate = useNavigate()

  if (!user || !isDemoSession()) return null

  function switchTo(role: UserRole) {
    const target = DEMO_ROLES.find((item) => item.role === role)
    if (!target) return
    login(DEMO_TOKEN, startDemo(role))
    navigate(target.home)
  }

  // Logging out on a protected page would redirect to /login, so go to the
  // demo page and let it end the session once it has loaded.
  function exit() {
    navigate('/demo', { state: { exitDemo: true } })
  }

  return (
    <div className="demo-banner" role="region" aria-label="Demo mode">
      <span className="demo-banner-label">Demo<span className="demo-banner-extra"> · sample data</span></span>
      <label className="demo-banner-switch">
        <span className="demo-visually-hidden">Viewing as</span>
        <select value={user.role} onChange={(event) => switchTo(event.target.value as UserRole)}>
          {DEMO_ROLES.map((item) => <option key={item.role} value={item.role}>{item.title}</option>)}
        </select>
      </label>
      <button type="button" onClick={exit}>Exit demo</button>
    </div>
  )
}
