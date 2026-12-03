import { useCallback, useEffect, useState } from 'react'
import styles from '../portal/portal.module.css'
import { InterviewCard, OfferCard, OnboardingChecklist, TaskList } from '../portal/ProcessWidgets'
import { Card } from '../../components/charts/Charts'
import { employerHome } from '../../lib/jobsApi'
import type { EmployerHome } from '../../lib/jobsTypes'

// Employer's personalised panels: next steps, interviews, offers and new
// hires being onboarded. Prototype (demo builds only).
export function EmployerTasks() {
  const [home, setHome] = useState<EmployerHome | null>(null)
  useEffect(() => { employerHome().then(setHome).catch(() => {}) }, [])
  if (!home) return null
  return (
    <Card title="Your next steps" subtitle="What needs you today, across all your jobs">
      <TaskList tasks={home.tasks} empty="Nothing waiting on you. New applicants and replies will show up here." />
    </Card>
  )
}

export function EmployerProcessPanels() {
  const [home, setHome] = useState<EmployerHome | null>(null)
  const [now] = useState(() => Date.now())
  const load = useCallback(() => { employerHome().then(setHome).catch(() => {}) }, [])
  useEffect(() => { load() }, [load])
  if (!home) return null
  const upcoming = home.interviews.filter((i) => new Date(i.at).getTime() > now - 3600_000)
  return <>
    <div className={styles.twoCol}>
      <section id="interviews" className={styles.anchor}>
        <Card title="Upcoming interviews" subtitle="Schedule more from a job’s candidate pipeline">
          {upcoming.length ? <div className={styles.itemList}>{upcoming.slice(0, 5).map((i) => <InterviewCard key={i.id} iv={i} viewer="staff" />)}</div> : <p className={styles.empty}>No interviews booked. Shortlist candidates, then schedule from the job page.</p>}
        </Card>
      </section>
      <section id="offers" className={styles.anchor}>
        <Card title="Offers" subtitle="Sent from the candidate pipeline">
          {home.offers.length ? <div className={styles.itemList}>{home.offers.slice(0, 5).map((o) => <OfferCard key={o.id} offer={o} viewer="employer" />)}</div> : <p className={styles.empty}>No offers yet. After an interview, use “Send offer” on the candidate’s card.</p>}
        </Card>
      </section>
    </div>
    {home.placements.length > 0 && (
      <section id="hires" className={styles.anchor}>
        <Card title="New hires" subtitle="Onboarding is shared: the new hire, Avenyra and you each have steps">
          <div className={styles.itemList}>
            {home.placements.map((p) => <OnboardingChecklist key={p.id} placement={p} canTick={(owner) => owner === 'employer'} onChange={load} />)}
          </div>
        </Card>
      </section>
    )}
  </>
}
