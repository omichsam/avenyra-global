import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { DEMO_ENABLED, DEMO_ROLES, DEMO_TOKEN, isDemoSession, startDemo } from '../lib/demo'
import { usePageMeta } from '../lib/usePageMeta'
import type { UserRole } from '../lib/types'
import NotFoundPage from './NotFoundPage'

// Pick a role and step into that portal with sample data (see lib/demo.ts).
export default function DemoPage() {
  usePageMeta({ title: 'Portal demo', noindex: true })
  const { isAuthenticated, login, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const exiting = (location.state as { exitDemo?: boolean } | null)?.exitDemo === true

  // Arriving from "Exit demo": end the demo session here.
  useEffect(() => {
    if (exiting && isDemoSession()) logout()
  }, [exiting, logout])

  if (!DEMO_ENABLED) return <NotFoundPage />

  // Don't replace a real session with a demo one.
  if (isAuthenticated && !isDemoSession()) {
    return (
      <main className="demo-page">
        <div className="demo-intro">
          <span className="demo-pill">Demo mode</span>
          <h1>You're signed in</h1>
          <p>Log out of your account first, then come back here to explore the demo.</p>
          <button type="button" className="demo-exit" onClick={logout}>Log out</button>
        </div>
      </main>
    )
  }

  function enter(role: UserRole, home: string) {
    login(DEMO_TOKEN, startDemo(role))
    navigate(home)
  }

  return (
    <main className="demo-page">
      <div className="demo-intro">
        <Link to="/" className="form-brand">Avenyra Global</Link>
        <span className="demo-pill">Demo mode</span>
        <h1>Explore the portal</h1>
        <p>
          Choose a role to open its dashboard with sample data. Nothing is sent to the real server,
          and any changes you make reset when you refresh the page.
        </p>
        <p className="demo-links">
          <Link to="/how-it-works">See how the four users interact →</Link>
          <Link to="/jobs">Browse the jobs board →</Link>
          <Link to="/employers">Advertise jobs (create an employer portal) →</Link>
        </p>
      </div>

      <div className="demo-roles">
        {DEMO_ROLES.map((item) => (
          <button key={item.role} type="button" className="demo-role" onClick={() => enter(item.role, item.home)}>
            <span className="demo-role-title">{item.title}</span>
            <span className="demo-role-who">{item.who}</span>
            <ul>
              {item.sees.map((line) => <li key={line}>{line}</li>)}
            </ul>
            <span className="demo-role-cta">Open dashboard →</span>
          </button>
        ))}
      </div>
    </main>
  )
}
