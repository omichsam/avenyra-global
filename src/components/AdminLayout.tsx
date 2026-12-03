import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import styles from '../pages/admin/admin-common.module.css'
import NotificationBell from './NotificationBell'
import useActiveNavInView from './useActiveNavInView'

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navRef = useActiveNavInView<HTMLElement>()
  return (
    <div className="admin-layout">
      <header className="admin-header">
        <strong>Avenyra <span>Admin</span></strong>
        <nav aria-label="Admin navigation" ref={navRef}>
          {__DEMO__ && user?.role === 'superadmin' && <NavLink to="/superadmin/overview">Overview</NavLink>}
          <NavLink to="/admin/dashboard">Dashboard</NavLink>
          <NavLink to="/admin/applicants">Applicants</NavLink>
          {__DEMO__ && <>
            <NavLink to="/admin/jobs">Job ads</NavLink>
            <NavLink to="/admin/insights">Sectors</NavLink>
            <NavLink to="/admin/journeys">Journeys</NavLink>
            <NavLink to="/admin/placements">Onboarding</NavLink>
          </>}
          <NavLink to="/admin/builder">Career builder</NavLink>
          {__DEMO__ && user?.role === 'superadmin' && <>
            <NavLink to="/superadmin/revenue">Revenue</NavLink>
            <NavLink to="/superadmin/employers">Employers</NavLink>
          </>}
          {user?.role === 'superadmin' && <>
            <NavLink to="/superadmin/users">Users</NavLink>
            <NavLink to="/superadmin/settings">Site settings</NavLink>
          </>}
        </nav>
        <div className="admin-header-actions">
          {__DEMO__ && <NavLink to="/how-it-works">How it works</NavLink>}
          {__DEMO__ && <NotificationBell />}
          <NavLink to="/changelog" title="What’s new">v{__APP_VERSION__}</NavLink>
          <NavLink to="/account" title={user?.email}>Account</NavLink>
          <button className={styles.secondaryBtn} onClick={logout}>Log out</button>
        </div>
      </header>
      <main className="admin-content"><Outlet /></main>
    </div>
  )
}
