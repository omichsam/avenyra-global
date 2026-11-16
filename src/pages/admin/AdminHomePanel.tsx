import { useEffect, useState } from 'react'
import styles from '../portal/portal.module.css'
import { ActivityFeed, InterviewCard, TaskList } from '../portal/ProcessWidgets'
import { Card, RankedBars } from '../../components/charts/Charts'
import { adminHome } from '../../lib/jobsApi'
import type { AdminHome } from '../../lib/jobsTypes'

// Admin's personal panel: their work queue, interviews coming up, what they
// did this week, and what the team is doing. Prototype (demo builds only).
export default function AdminHomePanel() {
  const [home, setHome] = useState<AdminHome | null>(null)
  useEffect(() => { adminHome().then(setHome).catch(() => {}) }, [])
  if (!home) return null
  return <>
    <Card title="Your work queue" subtitle="Decisions and follow-ups waiting on Avenyra, most urgent first">
      <TaskList tasks={home.tasks} empty="The queue is clear. New approvals and onboarding steps will appear here." />
    </Card>
    <div className={styles.twoCol}>
      <Card title="Interviews in the next two days" subtitle="Across every employer">
        {home.interviews_today.length
          ? <div className={styles.itemList}>{home.interviews_today.slice(0, 4).map((i) => <InterviewCard key={i.id} iv={i} viewer="staff" />)}</div>
          : <p className={styles.empty}>No interviews coming up.</p>}
      </Card>
      <div className={styles.stack}>
        <Card title="Your week" subtitle="What you’ve done in the last 7 days">
          <RankedBars rows={home.my_week.map((w) => ({ label: w.label, value: w.value }))} />
        </Card>
        <Card title="Team activity" subtitle="Latest actions by staff, employers and candidates">
          <ActivityFeed items={home.team_activity.slice(0, 6)} />
        </Card>
      </div>
    </div>
  </>
}
