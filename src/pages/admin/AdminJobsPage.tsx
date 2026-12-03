import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from './admin-common.module.css'
import { JobStatusBadge } from '../portal/Badges'
import { shortDate, salary } from '../portal/portalFormat'
import { StatRow, StatTile } from '../../components/charts/Charts'
import { adminJobs, moderateJob } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { Job, JobStatus } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const FILTERS: { key: '' | JobStatus; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'pending_review', label: 'Awaiting approval' },
  { key: 'live', label: 'Live' },
  { key: 'pending_payment', label: 'Awaiting payment' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'closed', label: 'Closed' },
]

// Moderation queue and register of every job ad.
export default function AdminJobsPage() {
  usePageMeta({ title: 'Job ads', noindex: true })
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [filter, setFilter] = useState<'' | JobStatus>('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const load = useCallback(() => {
    adminJobs().then(setJobs).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load job ads.'))
  }, [])
  useEffect(() => { load() }, [load])

  async function approve(job: Job) {
    await moderateJob(job.id, 'live')
    setNotice(`“${job.title}” is live on the jobs board.`)
    load()
  }
  async function reject(job: Job) {
    const reason = window.prompt(`Why is “${job.title}” being rejected? The employer will see this.`)
    if (!reason) return
    await moderateJob(job.id, 'rejected', reason)
    setNotice(`“${job.title}” rejected. ${job.employer_name} can edit and resubmit it.`)
    load()
  }

  const all = jobs ?? []
  const queue = all.filter((j) => j.status === 'pending_review')
  const shown = all.filter((j) => !filter || j.status === filter)

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>Job ads</h1><p className={common.pageSubtitle}>Approve paid listings and keep an eye on every job on the board.</p></div>
        <Link to="/admin/insights" className={common.secondaryBtn}>Sector analysis</Link>
      </div>
      {error && <p className={common.errorText}>{error}</p>}
      {notice && <p className={`${styles.notice} ${styles.noticeGood}`} role="status">{notice}</p>}

      <StatRow>
        <StatTile label="Awaiting approval" value={queue.length} hint="Paid, not yet published" />
        <StatTile label="Live" value={all.filter((j) => j.status === 'live').length} hint="On the jobs board now" />
        <StatTile label="Awaiting payment" value={all.filter((j) => j.status === 'pending_payment').length} hint="Drafts employers haven’t paid for" />
        <StatTile label="Total views" value={all.reduce((s, j) => s + j.views, 0).toLocaleString()} hint="Across all job ads" />
        <StatTile label="Applications" value={all.reduce((s, j) => s + j.applications, 0)} hint="Through the jobs board" />
      </StatRow>

      <div className={common.panel} style={{ margin: 0 }}>
        <h2>Approval queue</h2>
        {queue.length ? (
          <div className={common.tableWrap} style={{ border: 'none' }}>
            <table className={common.table}>
              <thead><tr><th>Job</th><th>Employer</th><th>Plan</th><th>Salary</th><th>Paid</th><th>Decision</th></tr></thead>
              <tbody>
                {queue.map((j) => (
                  <tr key={j.id}>
                    <td><Link to={`/admin/jobs/${j.id}`} style={{ fontWeight: 600, color: 'inherit' }}>{j.title}</Link><div className={styles.small + ' ' + styles.muted}>{j.sector_name} · {j.location}</div></td>
                    <td>{j.employer_name}</td>
                    <td>{j.plan === 'featured' ? 'Featured' : 'Standard'}</td>
                    <td>{salary(j)}</td>
                    <td>{shortDate(j.created_at)}</td>
                    <td><div className={styles.actions}>
                      <button type="button" className={common.primaryBtn} onClick={() => approve(j)}>Approve</button>
                      <button type="button" className={common.secondaryBtn} onClick={() => reject(j)}>Reject</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className={styles.empty}>Nothing waiting. Paid listings appear here for review.</p>}
      </div>

      <div className={common.panel} style={{ margin: 0 }}>
        <h2>All job ads</h2>
        <div className={common.tabs} role="tablist" style={{ marginBottom: 12 }}>
          {FILTERS.map((f) => (
            <button key={f.key || 'all'} type="button" role="tab" aria-selected={filter === f.key} className={`${common.tab} ${filter === f.key ? common.tabActive : ''}`} onClick={() => setFilter(f.key)}>
              {f.label} ({f.key ? all.filter((j) => j.status === f.key).length : all.length})
            </button>
          ))}
        </div>
        <div className={common.tableWrap} style={{ border: 'none' }}>
          <table className={common.table}>
            <thead><tr><th>Job</th><th>Employer</th><th>Status</th><th>Views</th><th>Applicants</th><th>Created</th></tr></thead>
            <tbody>
              {shown.map((j) => (
                <tr key={j.id}>
                  <td><Link to={`/admin/jobs/${j.id}`} style={{ fontWeight: 600, color: 'inherit' }}>{j.title}</Link><div className={styles.small + ' ' + styles.muted}>{j.sector_name} · {j.location} · {j.work_type}</div></td>
                  <td>{j.employer_name}</td>
                  <td><JobStatusBadge status={j.status} /></td>
                  <td>{j.views.toLocaleString()}</td>
                  <td>{j.applications}</td>
                  <td>{shortDate(j.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <div className={common.emptyState}>No job ads with this status.</div>}
        </div>
      </div>
    </div>
  )
}
