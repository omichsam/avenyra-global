import { useState } from 'react'
import { Link } from 'react-router-dom'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import { OWNER_LABEL, ago, longDate, weekdayTime } from './portalFormat'
import { respondInterview, respondOffer, setOnboardingItem } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { Interview, Offer, OnboardingOwner, Placement, Task } from '../../lib/jobsTypes'

// ---------- "Your next steps" ----------

export function TaskList({ tasks, empty }: { tasks: Task[]; empty: string }) {
  if (!tasks.length) return <p className={`${styles.notice} ${styles.noticeGood}`} style={{ margin: 0 }}><strong>All caught up.</strong> {empty}</p>
  return (
    <ul className={styles.tasks}>
      {tasks.map((t) => {
        const inner = <>
          <span className={styles.taskDot} aria-hidden="true" />
          <span className={styles.taskText}><strong>{t.title}</strong><span>{t.detail}</span></span>
          <span className={styles.taskCta}>{t.cta} →</span>
        </>
        const cls = `${styles.task} ${t.tone === 'urgent' ? styles.taskUrgent : ''}`
        return (
          <li key={t.id}>
            {t.href.startsWith('#')
              ? <a href={t.href} className={cls}>{inner}</a>
              : <Link to={t.href} className={cls}>{inner}</Link>}
          </li>
        )
      })}
    </ul>
  )
}

// ---------- Interviews ----------

const IV_STATUS: Record<Interview['status'], { label: string; cls: string }> = {
  scheduled: { label: 'Awaiting confirmation', cls: common.badgeGold },
  confirmed: { label: 'Confirmed', cls: common.badgeGreen },
  reschedule_requested: { label: 'Reschedule requested', cls: styles.badgeRed },
  completed: { label: 'Completed', cls: common.badgeGray },
  cancelled: { label: 'Cancelled', cls: common.badgeGray },
}

export function InterviewStatus({ status }: { status: Interview['status'] }) {
  return <span className={`${common.badge} ${IV_STATUS[status].cls}`}>{IV_STATUS[status].label}</span>
}

export function InterviewCard({ iv, viewer, onChange }: { iv: Interview; viewer: 'applicant' | 'staff'; onChange?: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now] = useState(() => Date.now())
  const upcoming = new Date(iv.at).getTime() > now
  async function respond(action: 'confirm' | 'reschedule') {
    const note = action === 'reschedule' ? window.prompt('What times would suit you better?') : undefined
    if (action === 'reschedule' && note === null) return
    setBusy(true)
    try { await respondInterview(iv.id, action, note ?? undefined); onChange?.() } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not update.') } finally { setBusy(false) }
  }
  return (
    <div className={styles.itemCard}>
      <div className={styles.itemHead}>
        <div>
          <strong>{viewer === 'applicant' ? iv.job_title : iv.applicant_name}</strong>
          <div className={styles.small + ' ' + styles.muted}>{viewer === 'applicant' ? iv.employer_name : iv.job_title}</div>
        </div>
        <InterviewStatus status={iv.status} />
      </div>
      <div className={styles.itemFacts}>
        <span><b>When</b> {weekdayTime(iv.at)}</span>
        <span><b>How</b> {iv.mode}</span>
      </div>
      <div className={styles.small + ' ' + styles.muted}>{iv.location} · arranged by {iv.scheduled_by}</div>
      {viewer === 'applicant' && upcoming && iv.status === 'scheduled' && (
        <div className={styles.actions} style={{ marginTop: 10 }}>
          <button type="button" className={common.primaryBtn} disabled={busy} onClick={() => respond('confirm')}>Confirm attendance</button>
          <button type="button" className={common.secondaryBtn} disabled={busy} onClick={() => respond('reschedule')}>Ask to reschedule</button>
        </div>
      )}
      {error && <p className={common.errorText}>{error}</p>}
    </div>
  )
}

// ---------- Offers ----------

const OFFER_STATUS: Record<Offer['status'], { label: string; cls: string }> = {
  sent: { label: 'Awaiting reply', cls: common.badgeGold },
  accepted: { label: 'Accepted', cls: common.badgeGreen },
  declined: { label: 'Declined', cls: common.badgeGray },
}

export function OfferCard({ offer, viewer, onChange }: { offer: Offer; viewer: 'applicant' | 'employer' | 'staff'; onChange?: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function respond(accept: boolean) {
    if (!window.confirm(accept ? `Accept the offer for ${offer.job_title}?` : `Decline the offer for ${offer.job_title}? This can’t be undone.`)) return
    setBusy(true)
    try { await respondOffer(offer.id, accept); onChange?.() } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not respond.') } finally { setBusy(false) }
  }
  return (
    <div className={`${styles.itemCard} ${offer.status === 'sent' && viewer === 'applicant' ? styles.itemCardHighlight : ''}`}>
      <div className={styles.itemHead}>
        <div>
          <strong>{viewer === 'applicant' ? offer.job_title : offer.applicant_name}</strong>
          <div className={styles.small + ' ' + styles.muted}>{viewer === 'applicant' ? offer.employer_name : offer.job_title} · sent {ago(offer.sent_at).toLowerCase()}</div>
        </div>
        <span className={`${common.badge} ${OFFER_STATUS[offer.status].cls}`}>{OFFER_STATUS[offer.status].label}</span>
      </div>
      <div className={styles.itemFacts}>
        <span><b>Salary</b> KES {offer.salary.toLocaleString()} a month</span>
        <span><b>Start</b> {longDate(offer.start_date)}</span>
      </div>
      {viewer === 'applicant' && offer.status === 'sent' && (
        <div className={styles.actions} style={{ marginTop: 10 }}>
          <button type="button" className={common.primaryBtn} disabled={busy} onClick={() => respond(true)}>Accept offer</button>
          <button type="button" className={common.secondaryBtn} disabled={busy} onClick={() => respond(false)}>Decline</button>
        </div>
      )}
      {error && <p className={common.errorText}>{error}</p>}
    </div>
  )
}

// ---------- Onboarding checklist ----------

export function OnboardingChecklist({ placement, canTick, onChange, compact = false }: {
  placement: Placement; canTick: (owner: OnboardingOwner) => boolean; onChange?: (p: Placement) => void; compact?: boolean;
}) {
  const [p, setP] = useState(placement)
  const [error, setError] = useState('')
  const done = p.items.filter((i) => i.done_at).length
  const pct = Math.round((done / p.items.length) * 100)

  async function toggle(key: string, value: boolean) {
    setError('')
    try {
      const next = await setOnboardingItem(p.id, key, value)
      setP(next)
      onChange?.(next)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not update this step.')
    }
  }

  const owners: OnboardingOwner[] = ['applicant', 'avenyra', 'employer']
  return (
    <div className={styles.itemCard}>
      <div className={styles.itemHead}>
        <div>
          <strong>{p.applicant_name}</strong>
          <div className={styles.small + ' ' + styles.muted}>{p.job_title} at {p.employer_name} · starts {longDate(p.start_date)}</div>
        </div>
        <span className={styles.small}><strong>{done}/{p.items.length}</strong> done</span>
      </div>
      <div className={styles.meter} aria-label={`${pct}% complete`}><span style={{ width: `${pct}%` }} /></div>
      {error && <p className={common.errorText} role="alert">{error}</p>}
      <div className={compact ? styles.checklistCompact : styles.checklist}>
        {owners.map((owner) => (
          <div key={owner}>
            <div className={styles.checklistHead}>{OWNER_LABEL[owner]}</div>
            <ul>
              {p.items.filter((i) => i.owner === owner).map((i) => {
                const editable = canTick(owner)
                return (
                  <li key={i.key} className={i.done_at ? styles.checkDone : ''}>
                    <label>
                      <input type="checkbox" checked={!!i.done_at} disabled={!editable} onChange={(e) => toggle(i.key, e.target.checked)} />
                      <span>{i.label}{i.done_at && <span className={styles.checkMeta}> · {i.done_by}, {ago(i.done_at).toLowerCase()}</span>}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------- Activity feed ----------

export function ActivityFeed({ items }: { items: { at: string; who: string; what: string; href: string }[] }) {
  if (!items.length) return <p className={styles.empty}>No activity yet.</p>
  return (
    <ul className={styles.feed}>
      {items.map((a, i) => (
        <li key={i}>
          <span className={styles.feedAvatar} aria-hidden="true">{a.who.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
          <span><strong>{a.who}</strong> <Link to={a.href}>{a.what}</Link><span className={styles.feedTime}>{ago(a.at)}</span></span>
        </li>
      ))}
    </ul>
  )
}
