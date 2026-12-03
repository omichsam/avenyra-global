import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { ActivityFeed, TaskList } from '../portal/ProcessWidgets'
import { greeting } from '../portal/portalFormat'
import { Card, ColumnChart, Legend, RankedBars, StatRow, StatTile } from '../../components/charts/Charts'
import { SERIES, kes, kesCompact } from '../../components/charts/format'
import { superadminOverview } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { SuperadminOverview } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'
import { useAuth } from '../../context/AuthContext'

// The superadmin's home: the whole business at a glance.
export default function SuperadminOverviewPage() {
  usePageMeta({ title: 'Business overview', noindex: true })
  const { user } = useAuth()
  const [o, setO] = useState<SuperadminOverview | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { superadminOverview().then(setO).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load the overview.')) }, [])

  if (error) return <p className={common.errorText}>{error}</p>
  if (!o) return <p className={common.pageSubtitle}>Loading the business overview…</p>
  const first = o.funnel[0]?.value || 1

  return (
    <div className={styles.stack}>
      <div className={styles.homeHead}>
        <div>
          <span className={styles.hello}>{greeting()}, {user?.full_name.split(' ')[0]}</span>
          <h1>Business overview</h1>
          <p className={common.pageSubtitle}>Revenue, growth and hiring across Avenyra, and the decisions waiting on you.</p>
        </div>
        <div className={styles.actions}>
          <Link to="/superadmin/revenue" className={common.secondaryBtn}>Revenue</Link>
          <Link to="/superadmin/employers" className={common.secondaryBtn}>Employers</Link>
          <Link to="/admin/dashboard" className={common.secondaryBtn}>Operations dashboard</Link>
        </div>
      </div>

      <StatRow>
        {o.kpis.map((k) => <StatTile key={k.label} label={k.label} value={k.value} hint={k.hint} delta={k.delta} deltaText={k.deltaText} unit={k.label.startsWith('Revenue') ? '%' : ''} />)}
      </StatRow>

      <Card title="Decisions waiting on you" subtitle="Approvals, onboarding and account reviews">
        <TaskList tasks={o.decisions} empty="Nothing needs a decision." />
      </Card>

      <div className={styles.twoCol}>
        <Card title="Revenue by month" subtitle="Job listing payments, last 6 months">
          <ColumnChart
            buckets={o.monthly_revenue.map((m) => ({ key: m.month, tick: m.month, title: m.month, values: [m.amount] }))}
            series={[{ name: 'Revenue', color: SERIES[1] }]}
            ariaLabel="Revenue by month for the last six months"
            tableHeading="Month"
            format={kes}
            height={210}
          />
        </Card>
        <Card title="Sign-ups by month" subtitle="New accounts, last 6 months" actions={<Legend items={[{ label: 'Applicants', color: SERIES[0] }, { label: 'Employers', color: SERIES[1] }]} />}>
          <ColumnChart
            buckets={o.monthly_signups.map((m) => ({ key: m.month, tick: m.month, title: m.month, values: [m.applicants, m.employers] }))}
            series={[{ name: 'Applicants', color: SERIES[0] }, { name: 'Employers', color: SERIES[1] }]}
            ariaLabel="New applicants and employers by month"
            tableHeading="Month"
            height={210}
          />
        </Card>
      </div>

      <div className={styles.twoCol}>
        <Card title="Hiring funnel" subtitle="Every job on the board, from views to hires">
          <RankedBars rows={o.funnel.map((f, i) => ({ label: f.label, value: f.value, note: i === 0 ? undefined : `${Math.round((f.value / first) * 1000) / 10}% of views` }))} />
        </Card>
        <Card title="Users by role">
          <RankedBars rows={o.users_by_role.map((u) => ({ label: u.label, value: u.value }))} />
        </Card>
      </div>

      <div className={styles.twoCol}>
        <Card title="Top employers" subtitle="By total spend" actions={<Link to="/superadmin/employers" className={styles.linkBtn}>All employers →</Link>}>
          <RankedBars rows={o.top_employers.map((e) => ({ label: e.name, value: e.value }))} format={kesCompact} color={SERIES[1]} />
        </Card>
        <Card title="Team activity" subtitle="Latest actions across the portal">
          <ActivityFeed items={o.team_activity} />
        </Card>
      </div>
    </div>
  )
}
