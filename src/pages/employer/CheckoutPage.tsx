import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { kes } from '../../components/charts/format'
import { checkout, employerJobs, listPlans } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { Job, JobPlan, Payment, PaymentMethod, PlanInfo } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const BULK_FROM = 3
const BULK_RATE = 0.1

// Pay for jobs after posting them. Payment is simulated in the prototype: no
// money moves and no card or M-Pesa details are stored or sent anywhere.
export default function CheckoutPage() {
  usePageMeta({ title: 'Checkout', noindex: true })
  const location = useLocation()
  const added = (location.state as { added?: string } | null)?.added
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [plans, setPlans] = useState<PlanInfo[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [plan, setPlan] = useState<JobPlan>('standard')
  const [method, setMethod] = useState<PaymentMethod>('M-Pesa')
  const [phone, setPhone] = useState('0712 345 678')
  const [stage, setStage] = useState<'choose' | 'waiting' | 'done'>('choose')
  const [receipt, setReceipt] = useState<Payment | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listPlans().then(setPlans).catch(() => {})
    employerJobs().then((all) => {
      const unpaid = all.filter((j) => j.status === 'pending_payment')
      setJobs(unpaid)
      setSelected(new Set(unpaid.map((j) => j.id)))
    }).catch(() => setError('Could not load your jobs.'))
  }, [])

  const price = plans.find((p) => p.id === plan)?.price ?? 0
  const count = selected.size
  const subtotal = price * count
  const discount = count >= BULK_FROM ? Math.round(subtotal * BULK_RATE) : 0
  const total = subtotal - discount
  const chosen = useMemo(() => (jobs ?? []).filter((j) => selected.has(j.id)), [jobs, selected])

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function pay() {
    setError('')
    setStage('waiting')
    // Stand-in for the M-Pesa STK push or card authorisation round trip.
    await new Promise((r) => setTimeout(r, 2200))
    try {
      const payment = await checkout({ job_ids: [...selected], plan, method, phone })
      setReceipt(payment)
      setStage('done')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Payment failed. Nothing was charged.')
      setStage('choose')
    }
  }

  if (stage === 'done' && receipt) {
    return (
      <div className={styles.stack} style={{ maxWidth: 720 }}>
        <div className={common.panel} style={{ margin: 0 }}>
          <p className={`${styles.notice} ${styles.noticeGood}`} style={{ marginTop: 0 }}><strong>Payment received. Thank you.</strong></p>
          <h1 style={{ margin: '8px 0' }}>Receipt</h1>
          <div className={styles.summaryRow}><span>Reference</span><strong>{receipt.reference}</strong></div>
          <div className={styles.summaryRow}><span>Paid by</span><span>{receipt.method}{receipt.method === 'M-Pesa' ? ` (${phone})` : ''}</span></div>
          <div className={styles.summaryRow}><span>Jobs</span><span>{chosen.map((j) => j.title).join(', ')}</span></div>
          <div className={styles.summaryRow}><span>Plan</span><span>{plans.find((p) => p.id === receipt.plan)?.name}</span></div>
          <div className={`${styles.summaryRow} ${styles.summaryTotal}`}><span>Total paid</span><span>{kes(receipt.amount)}</span></div>
          <h2 style={{ marginTop: 20 }}>What happens next</h2>
          <ol className={styles.timeline}>
            <li><div className={styles.tlTitle}>Avenyra reviews your {chosen.length === 1 ? 'job' : 'jobs'}</div><div className={styles.tlMeta}>Usually within one working day. In the demo, switch to Admin and approve them under Job ads.</div></li>
            <li><div className={styles.tlTitle}>Your listing goes live for {plans.find((p) => p.id === receipt.plan)?.days} days</div><div className={styles.tlMeta}>On the jobs board, matched to Avenyra’s talent pool.</div></li>
            <li><div className={styles.tlTitle}>Candidates apply; you manage them in your portal</div><div className={styles.tlMeta}>Move them through screening, interview, offer and hire.</div></li>
          </ol>
          <div className={styles.actions} style={{ marginTop: 18 }}>
            <Link to="/employer/dashboard" className={common.primaryBtn}>Back to dashboard</Link>
            <Link to="/employer/billing" className={common.secondaryBtn}>View billing</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>Checkout</h1><p className={common.pageSubtitle}>Pay for the jobs you’ve posted. They go to Avenyra for approval as soon as payment clears.</p></div>
      </div>
      {added && <p className={`${styles.notice} ${styles.noticeGood}`}><strong>“{added}” saved.</strong> Pay now, or <Link to="/employer/jobs/new" className={styles.linkBtn}>post another job</Link> first and pay for them together.</p>}
      {jobs && jobs.length === 0 && (
        <div className={common.panel} style={{ margin: 0 }}>
          <h2>Nothing to pay for</h2>
          <p className={styles.muted}>All your jobs are paid. Post a new one to get started.</p>
          <Link to="/employer/jobs/new" className={common.primaryBtn}>Post a job</Link>
        </div>
      )}
      {jobs && jobs.length > 0 && (
        <div className={styles.mainAside}>
          <div className={styles.stack}>
            <div className={common.panel} style={{ margin: 0 }}>
              <h2>1. Jobs to publish</h2>
              <div className={styles.stack} style={{ gap: 8 }}>
                {jobs.map((j) => (
                  <label key={j.id} className={`${styles.choice} ${selected.has(j.id) ? styles.choiceActive : ''}`}>
                    <input type="checkbox" checked={selected.has(j.id)} onChange={() => toggle(j.id)} />
                    <span><strong>{j.title}</strong><br /><span className={styles.small + ' ' + styles.muted}>{j.location} · {j.sector_name}</span></span>
                  </label>
                ))}
              </div>
              <p className={styles.small + ' ' + styles.muted}>Pay for {BULK_FROM} or more jobs together and save {BULK_RATE * 100}%.</p>
            </div>

            <div className={common.panel} style={{ margin: 0 }}>
              <h2>2. Choose a plan</h2>
              <div className={styles.plans}>
                {plans.map((p) => (
                  <button key={p.id} type="button" className={`${styles.plan} ${plan === p.id ? styles.planActive : ''}`} aria-pressed={plan === p.id} onClick={() => setPlan(p.id)}>
                    <span className={styles.planName}>{p.name}</span>
                    <span className={styles.planPrice}>{kes(p.price)} <span>per job, {p.days} days</span></span>
                    <ul className={styles.planPerks}>{p.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
                  </button>
                ))}
              </div>
            </div>

            <div className={common.panel} style={{ margin: 0 }}>
              <h2>3. Payment method</h2>
              <div className={styles.twoCol} style={{ gap: 8 }}>
                {(['M-Pesa', 'Card'] as PaymentMethod[]).map((m) => (
                  <label key={m} className={`${styles.choice} ${method === m ? styles.choiceActive : ''}`}>
                    <input type="radio" name="method" checked={method === m} onChange={() => setMethod(m)} /> {m === 'M-Pesa' ? 'M-Pesa' : 'Debit or credit card'}
                  </label>
                ))}
              </div>
              {method === 'M-Pesa' ? (
                <div className={common.field} style={{ marginTop: 12 }}><label htmlFor="phone">Safaricom number</label><input id="phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              ) : (
                <div className={styles.formGrid} style={{ marginTop: 12 }}>
                  <div className={`${common.field} ${styles.formFull}`}><label htmlFor="card">Card number</label><input id="card" inputMode="numeric" defaultValue="4242 4242 4242 4242" autoComplete="off" /></div>
                  <div className={common.field}><label htmlFor="exp">Expiry</label><input id="exp" defaultValue="12/29" autoComplete="off" /></div>
                  <div className={common.field}><label htmlFor="cvc">CVC</label><input id="cvc" defaultValue="123" autoComplete="off" /></div>
                </div>
              )}
              <p className={styles.small + ' ' + styles.muted}>Demo only: no money moves and these details aren’t stored or sent anywhere.</p>
            </div>
          </div>

          <aside className={styles.asideCard}>
            <div className={common.panel} style={{ margin: 0 }}>
              <h2>Order summary</h2>
              {stage === 'waiting' ? (
                <div className={styles.stk} role="status">
                  <span className={styles.spinner} aria-hidden="true" />
                  <strong>{method === 'M-Pesa' ? `Check your phone (${phone})` : 'Authorising your card…'}</strong>
                  <span className={styles.muted}>{method === 'M-Pesa' ? 'Enter your M-Pesa PIN to approve the payment.' : 'This takes a few seconds.'}</span>
                </div>
              ) : <>
                <div className={styles.summaryRow}><span>{count} {count === 1 ? 'job' : 'jobs'} × {kes(price)}</span><span>{kes(subtotal)}</span></div>
                {discount > 0 && <div className={styles.summaryRow}><span>Bulk discount ({BULK_RATE * 100}%)</span><span>−{kes(discount)}</span></div>}
                <div className={`${styles.summaryRow} ${styles.summaryTotal}`}><span>Total</span><span>{kes(total)}</span></div>
                {error && <p className={common.errorText} role="alert">{error}</p>}
                <button type="button" className={common.primaryBtn} style={{ width: '100%', marginTop: 12 }} disabled={count === 0} onClick={pay}>
                  Pay {kes(total)}{method === 'M-Pesa' ? ' with M-Pesa' : ''}
                </button>
              </>}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
