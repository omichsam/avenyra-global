import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import { OnboardingChecklist } from './ProcessWidgets'
import { longDate } from './portalFormat'
import { myPlacement } from '../../lib/jobsApi'
import type { Placement } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const WHY: { title: string; text: string }[] = [
  { title: 'National ID or passport', text: 'Confirms your identity for the employment contract and statutory registrations.' },
  { title: 'KRA PIN certificate', text: 'Needed so PAYE tax can be deducted and filed correctly on your behalf.' },
  { title: 'NSSF number', text: 'Your pension contributions are deducted and remitted to NSSF each month.' },
  { title: 'SHA (SHIF) number', text: 'Your Social Health Insurance Fund contribution is deducted from your salary.' },
  { title: 'Bank details', text: 'Where your salary is paid. Use an account in your own name.' },
]

// The new hire's onboarding: their checklist after accepting an offer.
export default function OnboardingPage() {
  usePageMeta({ title: 'Your onboarding', noindex: true })
  const [placement, setPlacement] = useState<Placement | null | undefined>(undefined)
  const load = useCallback(() => { myPlacement().then(setPlacement).catch(() => setPlacement(null)) }, [])
  useEffect(() => { load() }, [load])

  return (
    <main className="workflow-page">
      <Link to="/dashboard" className={styles.linkBtn}>← Back to dashboard</Link>
      <h1 style={{ margin: '14px 0 6px' }}>Your onboarding</h1>
      {placement === undefined && <p className={styles.muted}>Loading…</p>}
      {placement === null && (
        <div className={common.panel}>
          <h2>Nothing to do yet</h2>
          <p className={styles.muted}>Onboarding starts when you accept a job offer. Your offers appear on your dashboard.</p>
          <Link to="/jobs" className={common.primaryBtn}>Browse jobs</Link>
        </div>
      )}
      {placement && (
        <div className={styles.stack}>
          <p className={styles.muted} style={{ margin: 0 }}>
            Congratulations on your new role as <strong>{placement.job_title}</strong> at {placement.employer_name}, starting {longDate(placement.start_date)}.
            Complete your steps below. Avenyra verifies your documents, prepares your contract and adds you to payroll; your employer prepares your first day.
          </p>
          <OnboardingChecklist placement={placement} canTick={(owner) => owner === 'applicant'} onChange={setPlacement} />
          <div className={common.panel} style={{ margin: 0 }}>
            <h2>Why we need these documents</h2>
            <ul className={styles.relatedList}>
              {WHY.map((w) => <li key={w.title}><strong>{w.title}</strong><div className={styles.small + ' ' + styles.muted}>{w.text}</div></li>)}
            </ul>
            <p className={styles.small + ' ' + styles.muted}>Your documents are only seen by Avenyra’s onboarding team and are handled under Kenya’s Data Protection Act, 2019. Demo: ticking a step stands in for uploading the document.</p>
          </div>
        </div>
      )}
    </main>
  )
}
