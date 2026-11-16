import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from './admin-common.module.css'
import { RoleBadge } from '../portal/Badges'
import { shortDate } from '../portal/portalFormat'
import { Card, Legend, RankedBars, StackedBars, StatRow, StatTile } from '../../components/charts/Charts'
import { SERIES } from '../../components/charts/format'
import { listJourneys } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { JourneySummary } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const APPLICANT_STAGES = ['Discovered Avenyra', 'Created an account', 'Completed profile', 'Applied to a job', 'Shortlisted', 'Interviewed', 'Hired']
const EMPLOYER_STAGES = ['Discovered Avenyra', 'Created employer portal', 'Posted a job', 'Paid for a listing', 'Job went live', 'Received applicants', 'Made a hire']

// Every applicant and employer: how they arrived and how far they've got.
export default function JourneysPage() {
  usePageMeta({ title: 'User journeys', noindex: true })
  const [list, setList] = useState<JourneySummary[] | null>(null)
  const [error, setError] = useState('')
  const [role, setRole] = useState<'' | 'applicant' | 'employer'>('')
  const [source, setSource] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => { listJourneys().then(setList).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load journeys.')) }, [])

  const all = useMemo(() => list ?? [], [list])
  const sources = useMemo(() => [...new Set(all.map((j) => j.source))].sort(), [all])
  const shown = all.filter((j) => (!role || j.role === role) && (!source || j.source === source) && (!q || `${j.name} ${j.email}`.toLowerCase().includes(q.toLowerCase())))
  const applicants = all.filter((j) => j.role === 'applicant')
  const employers = all.filter((j) => j.role === 'employer')
  const funnel = (people: JourneySummary[], stages: string[]) => stages.map((label, i) => ({ label, value: people.filter((p) => p.stage_index >= i).length }))
  const bySource = sources.map((s) => ({ label: s, parts: [applicants.filter((a) => a.source === s).length, employers.filter((e) => e.source === s).length] })).sort((a, b) => b.parts[0] + b.parts[1] - (a.parts[0] + a.parts[1]))

  if (error) return <p className={common.errorText}>{error}</p>
  if (!list) return <p className={common.pageSubtitle}>Loading journeys…</p>
  const appFunnel = funnel(applicants, APPLICANT_STAGES)
  const empFunnel = funnel(employers, EMPLOYER_STAGES)

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>User journeys</h1><p className={common.pageSubtitle}>How each applicant and employer found Avenyra, and every step since. Open a person to see their full path.</p></div>
      </div>

      <StatRow>
        <StatTile label="People tracked" value={all.length} hint="Applicants and employers" />
        <StatTile label="Applicants" value={applicants.length} hint={`${appFunnel[3].value} have applied to a job`} />
        <StatTile label="Employers" value={employers.length} hint={`${empFunnel[3].value} have paid for a listing`} />
        <StatTile label="Top source" value={bySource[0]?.label ?? 'No data'} hint={bySource[0] ? `${bySource[0].parts[0] + bySource[0].parts[1]} people` : ''} />
      </StatRow>

      <div className={styles.twoCol}>
        <Card title="Applicant journey" subtitle="How many applicants reached each step">
          <RankedBars rows={appFunnel.map((f) => ({ label: f.label, value: f.value, note: `${applicants.length ? Math.round((f.value / applicants.length) * 100) : 0}%` }))} />
        </Card>
        <Card title="Employer journey" subtitle="How many employers reached each step">
          <RankedBars rows={empFunnel.map((f) => ({ label: f.label, value: f.value, note: `${employers.length ? Math.round((f.value / employers.length) * 100) : 0}%` }))} color={SERIES[1]} />
        </Card>
      </div>

      <Card title="Where people come from" subtitle="First visit, by channel" actions={<Legend items={[{ label: 'Applicants', color: SERIES[0] }, { label: 'Employers', color: SERIES[1] }]} />}>
        <StackedBars names={['Applicants', 'Employers']} rows={bySource} />
      </Card>

      <Card title="Everyone" subtitle={`${shown.length} of ${all.length} people`}>
        <div className={common.filterBar}>
          <input type="search" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
          <select value={role} onChange={(e) => setRole(e.target.value as typeof role)} aria-label="Role">
            <option value="">Applicants and employers</option>
            <option value="applicant">Applicants</option>
            <option value="employer">Employers</option>
          </select>
          <select value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source">
            <option value="">All sources</option>
            {sources.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div className={common.tableWrap} style={{ border: 'none' }}>
          <table className={common.table}>
            <thead><tr><th>Person</th><th>Role</th><th>Came from</th><th>Current step</th><th>First seen</th><th>Last active</th></tr></thead>
            <tbody>
              {shown.map((j) => (
                <tr key={j.user_id}>
                  <td><Link to={`/admin/journeys/${j.user_id}`} style={{ fontWeight: 600, color: 'inherit' }}>{j.name}</Link><div className={styles.small + ' ' + styles.muted}>{j.email}</div></td>
                  <td><RoleBadge role={j.role} /></td>
                  <td>{j.source}</td>
                  <td style={{ minWidth: 180 }}>
                    <div className={styles.small}>{j.stage}</div>
                    <div className={styles.progress} aria-label={`Step ${j.stage_index + 1} of ${j.stage_count}`}>
                      {Array.from({ length: j.stage_count }, (_, i) => <span key={i} className={i <= j.stage_index ? styles.on : ''} />)}
                    </div>
                  </td>
                  <td>{shortDate(j.first_seen)}</td>
                  <td>{shortDate(j.last_activity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <div className={common.emptyState}>No one matches these filters.</div>}
        </div>
      </Card>
    </div>
  )
}
