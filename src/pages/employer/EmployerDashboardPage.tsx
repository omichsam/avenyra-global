import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { JobStatusBadge, StageBadge } from '../portal/Badges'
import { longDate, shortDate } from '../portal/portalFormat'
import { Card, ColumnChart, StatRow, StatTile, Stepper } from '../../components/charts/Charts'
import { SERIES, kes } from '../../components/charts/format'
import { employerDashboard } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { EmployerDashboard } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'
import { greeting } from '../portal/portalFormat'
import { EmployerProcessPanels, EmployerTasks } from './EmployerHomePanels'
import { useAuth } from '../../context/AuthContext'

const JOURNEY = ['Post a job', 'Pay for the listing', 'Avenyra approves', 'Job goes live', 'Receive applicants', 'Make a hire']

export default function EmployerDashboardPage() {
  usePageMeta({ title: 'Employer dashboard', noindex: true })
  const { user } = useAuth()
  const [data, setData] = useState<EmployerDashboard | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    employerDashboard().then(setData).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load your dashboard.'))
  }, [])

  if (error) return <p className={common.errorText}>{error}</p>
  if (!data) return <p className={common.pageSubtitle}>Loading your dashboard…</p>

  const { employer, totals, jobs, recent_applications: recent, daily } = data
  const anyPaid = jobs.some((j) => j.status !== 'pending_payment')
  const anyLive = jobs.some((j) => j.published_at)
  // Where this employer is in the hiring journey.
  // Index of the current step; JOURNEY.length means every step is done.
  const step = totals.hired > 0 ? JOURNEY.length : totals.applications > 0 ? 5 : anyLive ? 4 : anyPaid ? 2 : jobs.length ? 1 : 0

  return (
    <div className={styles.stack}>
      <div className={styles.homeHead}>
        <div>
          <span className={styles.hello}>{greeting()}, {user?.full_name.split(' ')[0]}</span>
          <h1>{employer.name}</h1>
          <p className={common.pageSubtitle}>{employer.industry} · {employer.location}. Here’s what needs you and how your job ads are performing.</p>
        </div>
        <div className={styles.actions}>
          <Link to="/employer/jobs/new" className={common.primaryBtn}>Post a job</Link>
          <Link to="/jobs" className={common.secondaryBtn}>View jobs board</Link>
        </div>
      </div>

      <EmployerTasks />
      {totals.pending_review > 0 && (
        <p className={styles.notice}><strong>{totals.pending_review} paid {totals.pending_review === 1 ? 'job is' : 'jobs are'} waiting for Avenyra’s approval.</strong> Most are reviewed within a working day.</p>
      )}

      <Card title="Your hiring journey" subtitle="Where you are in the process, from posting to hiring">
        <Stepper steps={JOURNEY.map((label) => ({ label }))} current={step} />
      </Card>

      <StatRow>
        <StatTile label="Live jobs" value={totals.live} hint={`${jobs.length} posted in total`} />
        <StatTile label="Total views" value={totals.views.toLocaleString()} hint="Across all your job ads" />
        <StatTile label="Applicants" value={totals.applications} hint={totals.views ? `${Math.round((totals.applications / totals.views) * 1000) / 10}% of views applied` : 'No views yet'} />
        <StatTile label="Hires" value={totals.hired} hint="Candidates marked as hired" />
        <StatTile label="Total spend" value={kes(totals.spend)} hint="All listings paid so far" />
      </StatRow>

      {jobs.length === 0 ? (
        <Card title="Post your first job" subtitle="It takes about five minutes">
          <p className={styles.muted}>Describe the role, choose a sector and salary range, then pay for the listing. Avenyra reviews it and publishes it on the jobs board, where Kenyan professionals can apply.</p>
          <Link to="/employer/jobs/new" className={common.primaryBtn}>Post a job</Link>
        </Card>
      ) : <>
        <Card title="Daily views" subtitle="All your job ads, last 14 days">
          <ColumnChart
            buckets={daily.map((d) => ({ key: d.day, tick: shortDate(d.day), title: longDate(d.day), values: [d.views] }))}
            series={[{ name: 'Views', color: SERIES[0] }]}
            ariaLabel="Views of your job ads per day for the last 14 days"
            tableHeading="Day"
            height={200}
          />
        </Card>

        <Card title="Your jobs" actions={<Link to="/employer/jobs" className={styles.linkBtn}>Manage all jobs →</Link>}>
          <div className={common.tableWrap} style={{ border: 'none' }}>
            <table className={common.table}>
              <thead><tr><th>Job</th><th>Status</th><th>Views</th><th>Applicants</th><th>Posted</th></tr></thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id}>
                    <td><Link to={`/employer/jobs/${j.id}`} style={{ fontWeight: 600, color: 'inherit' }}>{j.title}</Link><div className={styles.small + ' ' + styles.muted}>{j.location} · {j.sector_name}</div></td>
                    <td><JobStatusBadge status={j.status} /></td>
                    <td>{j.views.toLocaleString()}</td>
                    <td>{j.applications}</td>
                    <td>{shortDate(j.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <EmployerProcessPanels />

        <Card title="Latest candidate activity" subtitle="Most recent changes across your jobs">
          {recent.length ? (
            <ul className={styles.relatedList}>
              {recent.map((a) => (
                <li key={a.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span><strong>{a.applicant_name}</strong> <span className={styles.muted}>for <Link to={`/employer/jobs/${a.job_id}`}>{a.job_title}</Link></span></span>
                  <span><StageBadge stage={a.stage} /> <span className={styles.small + ' ' + styles.muted}>{shortDate(a.history[a.history.length - 1].at)}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className={styles.empty}>No applicants yet. They’ll appear here as soon as someone applies.</p>}
        </Card>
      </>}
    </div>
  )
}
