import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { JobStatusBadge } from '../portal/Badges'
import { shortDate } from '../portal/portalFormat'
import { deleteJob, employerJobs, updateJob } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { Job, JobStatus } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const TABS: { key: 'all' | JobStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'pending_payment', label: 'Awaiting payment' },
  { key: 'pending_review', label: 'Awaiting approval' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'closed', label: 'Closed' },
]

export default function EmployerJobsPage() {
  usePageMeta({ title: 'My jobs', noindex: true })
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [tab, setTab] = useState<'all' | JobStatus>('all')
  const [error, setError] = useState('')
  const load = useCallback(() => {
    employerJobs().then(setJobs).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load your jobs.'))
  }, [])
  useEffect(() => { load() }, [load])

  async function remove(job: Job) {
    if (!window.confirm(`Delete the unpaid draft “${job.title}”?`)) return
    await deleteJob(job.id)
    load()
  }
  async function close(job: Job) {
    if (!window.confirm(`Close “${job.title}”? It will stop accepting applications.`)) return
    await updateJob(job.id, { status: 'closed' })
    load()
  }

  const shown = (jobs ?? []).filter((j) => tab === 'all' || j.status === tab)
  const unpaid = (jobs ?? []).filter((j) => j.status === 'pending_payment').length

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>My jobs</h1><p className={common.pageSubtitle}>Every job ad you’ve posted, from drafts to closed listings.</p></div>
        <div className={styles.actions}>
          {unpaid > 0 && <Link to="/employer/checkout" className={common.secondaryBtn}>Pay for {unpaid} {unpaid === 1 ? 'job' : 'jobs'}</Link>}
          <Link to="/employer/jobs/new" className={common.primaryBtn}>Post a job</Link>
        </div>
      </div>
      <div className={common.tabs} role="tablist">
        {TABS.map((t) => {
          const count = t.key === 'all' ? jobs?.length ?? 0 : (jobs ?? []).filter((j) => j.status === t.key).length
          return <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`${common.tab} ${tab === t.key ? common.tabActive : ''}`} onClick={() => setTab(t.key)}>{t.label} ({count})</button>
        })}
      </div>
      {error && <p className={common.errorText}>{error}</p>}
      {jobs && (
        <div className={common.tableWrap}>
          <table className={common.table}>
            <thead><tr><th>Job</th><th>Status</th><th>Plan</th><th>Views</th><th>Applicants</th><th>Posted</th><th>Actions</th></tr></thead>
            <tbody>
              {shown.map((j) => (
                <tr key={j.id}>
                  <td><Link to={`/employer/jobs/${j.id}`} style={{ fontWeight: 600, color: 'inherit' }}>{j.title}</Link><div className={styles.small + ' ' + styles.muted}>{j.location} · {j.work_type}</div></td>
                  <td><JobStatusBadge status={j.status} /></td>
                  <td>{j.plan === 'featured' ? 'Featured' : 'Standard'}</td>
                  <td>{j.views.toLocaleString()}</td>
                  <td>{j.applications}</td>
                  <td>{shortDate(j.created_at)}</td>
                  <td>
                    <div className={styles.actions}>
                      <Link to={`/employer/jobs/${j.id}`} className={styles.linkBtn}>Insights</Link>
                      {j.status !== 'closed' && <Link to={`/employer/jobs/${j.id}/edit`} className={styles.linkBtn}>Edit</Link>}
                      {j.status === 'pending_payment' && <button type="button" className={styles.linkBtn} onClick={() => remove(j)}>Delete</button>}
                      {j.status === 'live' && <button type="button" className={styles.linkBtn} onClick={() => close(j)}>Close</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <div className={common.emptyState}>No jobs here yet.</div>}
        </div>
      )}
    </div>
  )
}
