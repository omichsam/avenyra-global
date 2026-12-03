import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import styles from '../pages/admin/admin-common.module.css'
import NotificationBell from './NotificationBell'
import useActiveNavInView from './useActiveNavInView'

// Employer (job advertiser) portal: prototype, demo builds only.
export default function EmployerLayout() {
  const { logout } = useAuth()
  const navRef = useActiveNavInView<HTMLElement>()
  return (
    <div className="admin-layout">
      <header className="admin-header">
        <strong>Avenyra <span>Employers</span></strong>
        <nav aria-label="Employer navigation" ref={navRef}>
          <NavLink to="/employer/dashboard">Dashboard</NavLink>
          <NavLink to="/employer/jobs" end>My jobs</NavLink>
          <NavLink to="/employer/jobs/new">Post a job</NavLink>
          <NavLink to="/employer/checkout">Checkout</NavLink>
          <NavLink to="/employer/billing">Billing</NavLink>
          <NavLink to="/employer/company">Company</NavLink>
        </nav>
        <div className="admin-header-actions">
          <NavLink to="/jobs">Jobs board</NavLink>
          <NotificationBell />
          <NavLink to="/changelog" title="What’s new">v{__APP_VERSION__}</NavLink>
          <NavLink to="/account">Account</NavLink>
          <button className={styles.secondaryBtn} onClick={logout}>Log out</button>
        </div>
      </header>
      <main className="admin-content"><Outlet /></main>
    </div>
  )
}
