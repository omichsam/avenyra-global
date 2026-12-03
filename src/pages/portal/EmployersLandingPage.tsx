import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import PublicShell from './PublicShell'
import { kes } from '../../components/charts/format'
import { listPlans, registerEmployer } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { PlanInfo } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'
import { useAuth } from '../../context/AuthContext'
import { DEMO_ROLE_KEY, DEMO_TOKEN } from '../../lib/demoFlag'

// "Advertise jobs": how posting works, pricing, and creating an employer portal.
export default function EmployersLandingPage() {
  usePageMeta({ title: 'Advertise jobs', description: 'Post jobs in Kenya with Avenyra Global and pay per listing.', noindex: true })
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState<PlanInfo[]>([])
  const [form, setForm] = useState({ company: '', industry: '', size: '11-50 staff', location: 'Nairobi', full_name: '', email: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { listPlans().then(setPlans).catch(() => {}) }, [])
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))

  async function create(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      localStorage.setItem(DEMO_ROLE_KEY, 'employer')
      const { user: created } = await registerEmployer(form)
      login(DEMO_TOKEN, created)
      navigate('/employer/dashboard')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create your portal.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PublicShell>
      <section className={styles.hero}>
        <div className={styles.pageIntro} style={{ marginBottom: 0 }}>
          <span className={styles.eyebrow}>For employers</span>
          <h1>Advertise jobs to Kenya’s professionals</h1>
          <p>Create your employer portal for free, post as many jobs as you need, and pay only when you’re ready to publish. Every listing is reviewed by Avenyra and matched to our talent pool.</p>
          <div className={styles.actions} style={{ marginTop: 20 }}>
            <a href="#create" className={common.primaryBtn}>Create your employer portal</a>
            <Link to="/jobs" className={common.secondaryBtn}>See the jobs board</Link>
          </div>
        </div>
        <div className={styles.formCard} id="create">
          {user?.role === 'employer' ? <>
            <h2>You already have an employer portal</h2>
            <p className={styles.muted}>Head to your dashboard to post a job.</p>
            <Link to="/employer/dashboard" className={common.primaryBtn}>Open employer dashboard</Link>
          </> : user ? <>
            <h2>Signed in as {user.role}</h2>
            <p className={styles.muted}>Log out first to create a separate employer portal.</p>
          </> : <>
            <h2>Create your employer portal</h2>
            <p className={styles.muted} style={{ marginTop: 0 }}>Free to set up. You pay per job listing.</p>
            <form onSubmit={create}>
              <div className={styles.formGrid}>
                <div className={`${common.field} ${styles.formFull}`}><label htmlFor="c">Company name</label><input id="c" required value={form.company} onChange={(e) => set('company', e.target.value)} /></div>
                <div className={common.field}><label htmlFor="ind">Industry</label><input id="ind" required value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Banking, Logistics…" /></div>
                <div className={common.field}><label htmlFor="sz">Company size</label>
                  <select id="sz" value={form.size} onChange={(e) => set('size', e.target.value)}>
                    {['1-10 staff', '11-50 staff', '51-200 staff', '201-500 staff', '500+ staff'].map((o) => <option key={o}>{o}</option>)}
                  </select>
                </div>
                <div className={`${common.field} ${styles.formFull}`}><label htmlFor="loc">Head office</label><input id="loc" required value={form.location} onChange={(e) => set('location', e.target.value)} /></div>
                <div className={common.field}><label htmlFor="fn">Your name</label><input id="fn" required value={form.full_name} onChange={(e) => set('full_name', e.target.value)} /></div>
                <div className={common.field}><label htmlFor="em">Work email</label><input id="em" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} /></div>
              </div>
              {error && <p className={common.errorText} role="alert">{error}</p>}
              <button type="submit" className={common.primaryBtn} disabled={busy}>{busy ? 'Creating…' : 'Create portal'}</button>
              <p className={styles.small + ' ' + styles.muted}>Demo: this creates a sample employer account in your browser only.</p>
            </form>
          </>}
        </div>
      </section>

      <h2 style={{ marginBottom: 14 }}>How it works</h2>
      <ol className={styles.steps}>
        <li><strong>Create your portal</strong><span>Company profile and your login, in a minute.</span></li>
        <li><strong>Post your jobs</strong><span>Add one or several. They’re saved until you pay.</span></li>
        <li><strong>Pay per listing</strong><span>M-Pesa or card. Three or more jobs together get 10% off.</span></li>
        <li><strong>Hire</strong><span>Avenyra approves, the job goes live, and you track every candidate.</span></li>
      </ol>

      <h2 style={{ marginBottom: 14 }}>Pricing</h2>
      <div className={styles.plans}>
        {plans.map((p) => (
          <div key={p.id} className={styles.plan}>
            <span className={styles.planName}>{p.name}</span>
            <span className={styles.planPrice}>{kes(p.price)} <span>per job, {p.days} days</span></span>
            <ul className={styles.planPerks}>{p.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
          </div>
        ))}
      </div>
    </PublicShell>
  )
}
