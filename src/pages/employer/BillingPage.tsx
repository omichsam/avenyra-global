import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { longDate } from '../portal/portalFormat'
import { StatRow, StatTile } from '../../components/charts/Charts'
import { kes } from '../../components/charts/format'
import { employerPayments, listPlans } from '../../lib/jobsApi'
import type { Payment, PlanInfo } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

export default function BillingPage() {
  usePageMeta({ title: 'Billing', noindex: true })
  const [payments, setPayments] = useState<Payment[] | null>(null)
  const [plans, setPlans] = useState<PlanInfo[]>([])
  useEffect(() => {
    employerPayments().then(setPayments).catch(() => setPayments([]))
    listPlans().then(setPlans).catch(() => {})
  }, [])

  const total = (payments ?? []).reduce((s, p) => s + p.amount, 0)
  const jobsPaid = (payments ?? []).reduce((s, p) => s + p.job_ids.length, 0)

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>Billing</h1><p className={common.pageSubtitle}>Your payments and receipts for job listings.</p></div>
        <Link to="/employer/checkout" className={common.primaryBtn}>Go to checkout</Link>
      </div>
      <StatRow>
        <StatTile label="Total spend" value={kes(total)} hint="All time" />
        <StatTile label="Payments" value={payments?.length ?? 0} hint="Receipts below" />
        <StatTile label="Listings paid" value={jobsPaid} hint="Jobs published or awaiting approval" />
        <StatTile label="Average per listing" value={jobsPaid ? kes(total / jobsPaid) : 'No data'} hint="Including bulk discounts" />
      </StatRow>
      <div className={common.panel} style={{ margin: 0 }}>
        <h2>Payment history</h2>
        <div className={common.tableWrap} style={{ border: 'none' }}>
          <table className={common.table}>
            <thead><tr><th>Date</th><th>Reference</th><th>Plan</th><th>Jobs</th><th>Method</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {(payments ?? []).map((p) => (
                <tr key={p.id}>
                  <td>{longDate(p.created_at)}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>{p.reference}</td>
                  <td>{plans.find((x) => x.id === p.plan)?.name ?? p.plan}</td>
                  <td>{p.job_ids.length}</td>
                  <td>{p.method}</td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{kes(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {payments && payments.length === 0 && <div className={common.emptyState}>No payments yet.</div>}
        </div>
      </div>
      <div className={common.panel} style={{ margin: 0 }}>
        <h2>Plans</h2>
        <div className={styles.plans}>
          {plans.map((p) => (
            <div key={p.id} className={styles.plan}>
              <span className={styles.planName}>{p.name}</span>
              <span className={styles.planPrice}>{kes(p.price)} <span>per job, {p.days} days</span></span>
              <ul className={styles.planPerks}>{p.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
