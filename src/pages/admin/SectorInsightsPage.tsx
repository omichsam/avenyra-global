import { useEffect, useState } from 'react'
import styles from '../portal/portal.module.css'
import common from './admin-common.module.css'
import { Card, Legend, RankedBars, StackedBars, StatRow, StatTile } from '../../components/charts/Charts'
import { SERIES, kes } from '../../components/charts/format'
import { sectorInsights } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { SectorInsight } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

type Data = { sectors: SectorInsight[]; totals: { jobs: number; live: number; applications: number; hires: number; views: number } }

// Job-sector analysis: demand (jobs), supply (talent pool), competition,
// conversion, outcomes and pay, per sector.
export default function SectorInsightsPage() {
  usePageMeta({ title: 'Sector analysis', noindex: true })
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { sectorInsights().then(setData).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load sector analysis.')) }, [])

  if (error) return <p className={common.errorText}>{error}</p>
  if (!data) return <p className={common.pageSubtitle}>Loading sector analysis…</p>
  const { sectors, totals } = data
  const byCompetition = [...sectors].sort((a, b) => b.applicants_per_job - a.applicants_per_job)
  const hottest = byCompetition[0]
  const underserved = [...sectors].filter((s) => s.live_jobs > 0).sort((a, b) => a.talent_pool / a.live_jobs - b.talent_pool / b.live_jobs)[0]

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>Sector analysis</h1><p className={common.pageSubtitle}>Demand from employers against supply from applicants, sector by sector.</p></div>
      </div>

      <StatRow>
        <StatTile label="Job ads" value={totals.jobs} hint={`${totals.live} live now`} />
        <StatTile label="Job views" value={totals.views.toLocaleString()} hint="All sectors" />
        <StatTile label="Applications" value={totals.applications} hint={totals.views ? `${Math.round((totals.applications / totals.views) * 1000) / 10}% of views` : ''} />
        <StatTile label="Hires" value={totals.hires} hint={totals.applications ? `${Math.round((totals.hires / totals.applications) * 1000) / 10}% of applications` : ''} />
      </StatRow>

      {hottest && underserved && (
        <div className={styles.twoCol}>
          <p className={styles.notice} style={{ margin: 0 }}><strong>Most competitive: {hottest.sector}.</strong> {hottest.applicants_per_job} applicants per job. Employers here can be selective; featured listings matter less.</p>
          <p className={`${styles.notice} ${styles.noticeWarn}`} style={{ margin: 0 }}><strong>Hardest to fill: {underserved.sector}.</strong> {underserved.talent_pool} applicants in the talent pool for {underserved.live_jobs} live {underserved.live_jobs === 1 ? 'job' : 'jobs'}. Worth sourcing more candidates.</p>
        </div>
      )}

      <Card title="Applications by sector" subtitle="All job ads in each sector" actions={<Legend items={[{ label: 'Still in process', color: SERIES[0] }, { label: 'Hired', color: SERIES[1] }]} />}>
        <StackedBars names={['Still in process', 'Hired']} rows={sectors.map((s) => ({ label: s.sector, parts: [s.applications - s.hires, s.hires], note: `${s.hires} hired` }))} />
      </Card>

      <div className={styles.twoCol}>
        <Card title="Competition" subtitle="Applicants per published job">
          <RankedBars rows={byCompetition.map((s) => ({ label: s.sector, value: s.applicants_per_job }))} format={(n) => n.toFixed(1)} />
        </Card>
        <Card title="View to apply rate" subtitle="Share of job views that became applications">
          <RankedBars rows={[...sectors].sort((a, b) => b.conversion - a.conversion).map((s) => ({ label: s.sector, value: s.conversion }))} format={(n) => `${n}%`} />
        </Card>
        <Card title="Talent pool" subtitle="Applicants who chose each career field">
          <RankedBars rows={[...sectors].sort((a, b) => b.talent_pool - a.talent_pool).map((s) => ({ label: s.sector, value: s.talent_pool, note: `${s.live_jobs} live ${s.live_jobs === 1 ? 'job' : 'jobs'}` }))} />
        </Card>
        <Card title="Median advertised salary" subtitle="Midpoint of each job’s range, KES a month">
          <RankedBars rows={[...sectors].filter((s) => s.median_salary).sort((a, b) => (b.median_salary ?? 0) - (a.median_salary ?? 0)).map((s) => ({ label: s.sector, value: s.median_salary ?? 0 }))} format={kes} />
        </Card>
      </div>

      <Card title="Sector table" subtitle="Every figure on this page, in one place">
        <div className={common.tableWrap} style={{ border: 'none' }}>
          <table className={common.table}>
            <thead><tr><th>Sector</th><th>Live / all jobs</th><th>Views</th><th>Applications</th><th>Per job</th><th>View to apply</th><th>Hires</th><th>Talent pool</th><th>Median salary</th><th>Top locations</th></tr></thead>
            <tbody>
              {sectors.map((s) => (
                <tr key={s.sector_id}>
                  <td style={{ fontWeight: 600 }}>{s.sector}</td>
                  <td>{s.live_jobs} / {s.total_jobs}</td>
                  <td>{s.views.toLocaleString()}</td>
                  <td>{s.applications}</td>
                  <td>{s.applicants_per_job.toFixed(1)}</td>
                  <td>{s.conversion}%</td>
                  <td>{s.hires}</td>
                  <td>{s.talent_pool}</td>
                  <td>{s.median_salary ? kes(s.median_salary) : 'No data'}</td>
                  <td>{s.top_locations.map((l) => l.name).join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
