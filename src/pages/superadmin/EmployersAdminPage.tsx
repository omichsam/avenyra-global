import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { shortDate } from '../portal/portalFormat'
import { StatRow, StatTile } from '../../components/charts/Charts'
import { kes } from '../../components/charts/format'
import { listEmployers, setEmployerActive } from '../../lib/jobsApi'
import type { EmployerSummary } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

// Employer accounts on the jobs marketplace.
export default function EmployersAdminPage() {
  usePageMeta({ title: 'Employers', noindex: true })
  const [list, setList] = useState<EmployerSummary[] | null>(null)
  const load = useCallback(() => { listEmployers().then(setList).catch(() => setList([])) }, [])
  useEffect(() => { load() }, [load])

  async function toggle(e: EmployerSummary) {
    const verb = e.is_active ? 'Suspend' : 'Reactivate'
    if (!window.confirm(`${verb} ${e.name}?${e.is_active ? ' Their live jobs will be closed.' : ''}`)) return
    await setEmployerActive(e.id, !e.is_active)
    load()
  }

  const all = list ?? []
  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}><div><h1>Employers</h1><p className={common.pageSubtitle}>Companies advertising jobs through Avenyra.</p></div></div>
      <StatRow>
        <StatTile label="Employers" value={all.length} hint={`${all.filter((e) => e.is_active).length} active`} />
        <StatTile label="Live jobs" value={all.reduce((s, e) => s + e.live_jobs, 0)} hint={`${all.reduce((s, e) => s + e.jobs, 0)} posted in total`} />
        <StatTile label="Applicants received" value={all.reduce((s, e) => s + e.applications, 0)} hint="Across all employers" />
        <StatTile label="Total spend" value={kes(all.reduce((s, e) => s + e.spend, 0))} hint="All listings paid" />
      </StatRow>
      <div className={common.tableWrap}>
        <table className={common.table}>
          <thead><tr><th>Company</th><th>Contact</th><th>Jobs</th><th>Applicants</th><th>Spend</th><th>Joined</th><th>Status</th><th /></tr></thead>
          <tbody>
            {all.map((e) => (
              <tr key={e.id}>
                <td><Link to={`/admin/journeys/${e.contact_user_id}`} style={{ fontWeight: 600, color: 'inherit' }}>{e.name}</Link><div className={styles.small + ' ' + styles.muted}>{e.industry} · {e.size} · {e.location}</div></td>
                <td>{e.contact_name}<div className={styles.small + ' ' + styles.muted}>{e.contact_email}</div></td>
                <td>{e.live_jobs} live / {e.jobs}</td>
                <td>{e.applications}</td>
                <td>{kes(e.spend)}</td>
                <td>{shortDate(e.created_at)}</td>
                <td><span className={`${common.badge} ${e.is_active ? common.badgeGreen : common.badgeGray}`}>{e.is_active ? 'Active' : 'Suspended'}</span></td>
                <td><button type="button" className={common.iconBtn} onClick={() => toggle(e)}>{e.is_active ? 'Suspend' : 'Reactivate'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
