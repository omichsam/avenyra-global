import { useEffect, useState } from 'react'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { longDate, shortDate } from '../portal/portalFormat'
import { Card, ColumnChart, RankedBars, StatRow, StatTile } from '../../components/charts/Charts'
import { SERIES, kes, kesCompact } from '../../components/charts/format'
import { revenueReport } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { RevenueReport } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

// Job-listing revenue for the superadmin.
export default function RevenuePage() {
  usePageMeta({ title: 'Revenue', noindex: true })
  const [r, setR] = useState<RevenueReport | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { revenueReport().then(setR).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load revenue.')) }, [])

  if (error) return <p className={common.errorText}>{error}</p>
  if (!r) return <p className={common.pageSubtitle}>Loading revenue…</p>

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>Revenue</h1><p className={common.pageSubtitle}>Income from employers paying for job listings.</p></div>
      </div>

      <StatRow>
        <StatTile label="Total revenue" value={kes(r.total)} hint="All time" />
        <StatTile label="This month" value={kes(r.this_month)} hint="Since the 1st" />
        <StatTile label="Payments" value={r.payments_count} hint="Successful checkouts" />
        <StatTile label="Average order" value={kes(r.average_order)} hint="Per checkout" />
      </StatRow>

      <Card title="Weekly revenue" subtitle="Last 10 weeks">
        <ColumnChart
          buckets={r.by_week.map((w) => ({ key: w.week, tick: shortDate(w.week), title: `Week of ${shortDate(w.week)}`, values: [w.amount] }))}
          series={[{ name: 'Revenue', color: SERIES[1] }]}
          ariaLabel="Revenue per week for the last 10 weeks"
          tableHeading="Week starting"
          format={kes}
          height={220}
        />
      </Card>

      <div className={styles.twoCol}>
        <Card title="By plan" subtitle="Standard and featured listings">
          <RankedBars rows={r.by_plan.map((p) => ({ label: p.name, value: p.amount, note: `${r.total ? Math.round((p.amount / r.total) * 100) : 0}%` }))} format={kesCompact} />
        </Card>
        <Card title="By payment method">
          <RankedBars rows={r.by_method.map((p) => ({ label: p.name, value: p.amount, note: `${r.total ? Math.round((p.amount / r.total) * 100) : 0}%` }))} format={kesCompact} />
        </Card>
      </div>

      <Card title="Top employers" subtitle="By total spend">
        <RankedBars rows={r.by_employer.map((p) => ({ label: p.name, value: p.amount }))} format={kesCompact} />
      </Card>

      <Card title="All payments" subtitle="Newest first">
        <div className={common.tableWrap} style={{ border: 'none' }}>
          <table className={common.table}>
            <thead><tr><th>Date</th><th>Employer</th><th>Reference</th><th>Plan</th><th>Jobs</th><th>Method</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {r.payments.map((p) => (
                <tr key={p.id}>
                  <td>{longDate(p.created_at)}</td>
                  <td>{p.employer_name}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>{p.reference}</td>
                  <td>{r.plans.find((x) => x.id === p.plan)?.name}</td>
                  <td>{p.job_ids.length}</td>
                  <td>{p.method}</td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{kes(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
