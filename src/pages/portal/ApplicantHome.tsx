import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import { FeaturedBadge, StageBadge } from './Badges'
import { ago, initials, salary, shortDate } from './portalFormat'
import { InterviewCard, OfferCard, OnboardingChecklist, TaskList } from './ProcessWidgets'
import { Card, StatRow, StatTile, Stepper } from '../../components/charts/Charts'
import { applicantHome, createJobAlert, deleteJobAlert, unsaveJob } from '../../lib/jobsApi'
import { listCategories } from '../../lib/api'
import type { Category } from '../../lib/types'
import { STAGE_LABEL, STAGE_ORDER, type ApplicantHome as Home } from '../../lib/jobsTypes'

function StrengthRing({ value }: { value: number }) {
  const r = 22
  const c = 2 * Math.PI * r
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={`Profile ${value}% complete`}>
      <circle cx="28" cy="28" r={r} fill="none" stroke="#ECE8F1" strokeWidth="6" />
      <circle cx="28" cy="28" r={r} fill="none" stroke="#5B4B9F" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (value / 100) * c} transform="rotate(-90 28 28)" />
      <text x="28" y="29" textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="#1C1830">{value}%</text>
    </svg>
  )
}

// The applicant's personalised home: what to do next, interviews and offers
// to answer, onboarding after a hire, applications, saved jobs, alerts and
// recommendations. Prototype (demo builds only).
export default function ApplicantHome() {
  const [home, setHome] = useState<Home | null>(null)
  const [sectors, setSectors] = useState<Category[]>([])
  const [alertSector, setAlertSector] = useState('')
  const [alertLocation, setAlertLocation] = useState('')
  const [now] = useState(() => Date.now())
  const load = useCallback(() => { applicantHome().then(setHome).catch(() => {}) }, [])
  useEffect(() => { load(); listCategories().then(setSectors).catch(() => {}) }, [load])

  async function addAlert(e: FormEvent) {
    e.preventDefault()
    if (!alertSector && !alertLocation.trim()) return
    await createJobAlert({ sector_id: alertSector || null, sector_name: sectors.find((s) => s.id === alertSector)?.name ?? null, location: alertLocation.trim() || null })
    setAlertSector('')
    setAlertLocation('')
    load()
  }

  if (!home) return null
  const { tasks, stats, interviews, offers, placement, applications, saved, alerts, recommended } = home
  const upcoming = interviews.filter((i) => new Date(i.at).getTime() > now - 3600_000)

  return (
    <div className={styles.stack} style={{ margin: '28px 0' }}>
      <Card title="Your next steps" subtitle="Picked for you from your applications, interviews and offers">
        <TaskList tasks={tasks} empty="Nothing needs your attention right now. We’ll let you know when something changes." />
      </Card>

      <StatRow>
        <StatTile label="Profile strength" value={<span className={styles.profileRing}><StrengthRing value={home.profile_strength} /></span>} hint={home.profile_strength < 100 ? 'Complete your profile to stand out' : 'Looking great'} />
        <StatTile label="Applications" value={stats.applied} hint={`${stats.in_progress} still in progress`} />
        <StatTile label="Upcoming interviews" value={stats.interviews} hint={stats.interviews ? 'See the details below' : 'None scheduled'} />
        <StatTile label="Offers to answer" value={stats.offers} hint={stats.offers ? 'Reply before it expires' : 'None right now'} />
      </StatRow>

      {offers.length > 0 && (
        <section id="offers" className={styles.anchor}>
          <Card title="Job offers" subtitle="Accepting an offer starts your onboarding">
            <div className={styles.itemList}>{offers.map((o) => <OfferCard key={o.id} offer={o} viewer="applicant" onChange={load} />)}</div>
          </Card>
        </section>
      )}

      {upcoming.length > 0 && (
        <section id="interviews" className={styles.anchor}>
          <Card title="Interviews" subtitle="Confirm so the employer knows you’ll be there">
            <div className={styles.itemList}>{upcoming.map((i) => <InterviewCard key={i.id} iv={i} viewer="applicant" onChange={load} />)}</div>
          </Card>
        </section>
      )}

      {placement && (
        <Card title="Your onboarding" subtitle="Complete your steps; Avenyra and your employer handle theirs" actions={<Link to="/onboarding" className={styles.linkBtn}>Open onboarding →</Link>}>
          <OnboardingChecklist placement={placement} canTick={(owner) => owner === 'applicant'} onChange={load} />
        </Card>
      )}

      <Card title="Your job applications" actions={<Link to="/jobs" className={styles.linkBtn}>Browse jobs →</Link>}>
        {applications.length === 0 && <p className={styles.empty}>You haven’t applied to any jobs yet. Your profile is ready to send; find a role on the jobs board.</p>}
        <div className={styles.itemList}>
          {applications.map((a) => (
            <div key={a.id} className={styles.itemCard}>
              <div className={styles.itemHead}>
                <div>
                  <Link to={`/jobs/${a.job_id}`} style={{ fontWeight: 700, color: 'var(--indigo)', textDecoration: 'none' }}>{a.job_title}</Link>
                  <div className={styles.small + ' ' + styles.muted}>{a.employer_name} · applied {shortDate(a.applied_at)} · updated {ago(a.history[a.history.length - 1].at).toLowerCase()}</div>
                </div>
                <StageBadge stage={a.stage} />
              </div>
              {a.stage === 'rejected'
                ? <p className={styles.small + ' ' + styles.muted} style={{ margin: 0 }}>The employer chose other candidates. Similar roles are recommended below.</p>
                : <Stepper steps={STAGE_ORDER.map((s) => ({ label: STAGE_LABEL[s] }))} current={a.stage === 'hired' ? STAGE_ORDER.length : STAGE_ORDER.indexOf(a.stage)} />}
            </div>
          ))}
        </div>
      </Card>

      <div className={styles.twoCol}>
        <Card title="Saved jobs" subtitle="Roles you’re keeping an eye on">
          {saved.length ? (
            <ul className={styles.relatedList}>
              {saved.map((j) => (
                <li key={j.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span><Link to={`/jobs/${j.id}`}>{j.title}</Link><div className={styles.small + ' ' + styles.muted}>{j.employer_name} · {j.location}</div></span>
                  <button type="button" className={styles.linkBtn} onClick={async () => { await unsaveJob(j.id); load() }}>Remove</button>
                </li>
              ))}
            </ul>
          ) : <p className={styles.empty}>Use “Save job” on any job page to keep it here.</p>}
        </Card>
        <Card title="Job alerts" subtitle="We’ll tell you when matching jobs go live">
          {alerts.length > 0 && (
            <ul className={styles.chipList}>
              {alerts.map((a) => (
                <li key={a.id} className={styles.chip}>
                  {a.sector_name ?? 'Any sector'}{a.location ? `, ${a.location}` : ''} · {a.matches} open
                  <button type="button" aria-label="Delete alert" onClick={async () => { await deleteJobAlert(a.id); load() }}>×</button>
                </li>
              ))}
            </ul>
          )}
          <form className={styles.alertForm} onSubmit={addAlert}>
            <select value={alertSector} onChange={(e) => setAlertSector(e.target.value)} aria-label="Alert sector">
              <option value="">Any sector</option>
              {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input placeholder="Location (optional)" value={alertLocation} onChange={(e) => setAlertLocation(e.target.value)} aria-label="Alert location" />
            <button type="submit" className={common.secondaryBtn}>Add alert</button>
          </form>
        </Card>
      </div>

      {recommended.length > 0 && (
        <Card title="Recommended for you" subtitle="Open roles that match your career field come first">
          <ul className={styles.jobList}>
            {recommended.map((j) => (
              <li key={j.id}>
                <Link to={`/jobs/${j.id}`} className={`${styles.jobCard} ${j.plan === 'featured' ? styles.jobCardFeatured : ''}`}>
                  <span className={styles.logo} aria-hidden="true">{initials(j.employer_name)}</span>
                  <span>
                    <span className={styles.jobTitle}>{j.title}{j.plan === 'featured' && <FeaturedBadge />}</span>
                    <span className={styles.jobMeta}>{j.employer_name} · {j.location} · {j.sector_name}</span>
                  </span>
                  <span className={styles.jobRight}><span className={styles.jobSalary}>{salary(j)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
