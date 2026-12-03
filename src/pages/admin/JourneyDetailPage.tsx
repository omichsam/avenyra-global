import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from './admin-common.module.css'
import { RoleBadge } from '../portal/Badges'
import { dateTime, shortDate } from '../portal/portalFormat'
import { Card, Stepper } from '../../components/charts/Charts'
import { getJourney } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import type { JourneyDetail } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const KIND_LABEL: Record<string, string> = {
  acquisition: 'Arrival', account: 'Account', application: 'Application', job: 'Job ad', payment: 'Payment', moderation: 'Avenyra review', outcome: 'Outcome',
}

// One person's complete path: how they arrived, each step they reached, and
// every event since, with links to the related records.
export default function JourneyDetailPage() {
  const { id = '' } = useParams()
  const [j, setJ] = useState<JourneyDetail | null>(null)
  const [error, setError] = useState('')
  usePageMeta({ title: j ? `${j.name}: journey` : 'Journey', noindex: true })
  useEffect(() => { getJourney(id).then(setJ).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load this journey.')) }, [id])

  if (error) return <p className={common.errorText}>{error}</p>
  if (!j) return <p className={common.pageSubtitle}>Loading journey…</p>
  const allDone = j.stages.every((s) => s.reached_at)

  return (
    <div className={styles.stack}>
      <Link to="/admin/journeys" className={styles.linkBtn}>← All journeys</Link>
      <div className={common.pageHeader}>
        <div>
          <h1>{j.name}</h1>
          <p className={common.pageSubtitle}>{j.email} &nbsp;<RoleBadge role={j.role} /> &nbsp;Came from {j.source}, first seen {shortDate(j.first_seen)}</p>
        </div>
      </div>

      <Card title="Journey" subtitle={allDone ? 'Every step completed' : `Currently at: ${j.stage}`}>
        <Stepper steps={j.stages.map((s) => ({ label: s.label, meta: s.reached_at ? shortDate(s.reached_at) : null }))} current={allDone ? j.stages.length : j.stage_index + 1} />
      </Card>

      <div className={styles.metricGrid}>
        {j.metrics.map((m) => <div key={m.label} className={styles.metric}><span>{m.label}</span><strong>{m.value}</strong></div>)}
      </div>

      <div className={styles.mainAside}>
        <Card title="Everything that happened" subtitle="Oldest first">
          <ol className={styles.timeline}>
            {j.events.map((e, i) => (
              <li key={i} className={styles[`kind-${e.kind}`]}>
                <div className={styles.tlTitle}>{e.title}</div>
                <div className={styles.tlMeta}>{dateTime(e.at)} · {KIND_LABEL[e.kind]}{e.detail ? ` · ${e.detail}` : ''}</div>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Related records">
          {j.related.length ? (
            <ul className={styles.relatedList}>
              {j.related.map((r) => <li key={r.href + r.label}><Link to={r.href}>{r.label}</Link><div className={styles.small + ' ' + styles.muted}>{r.meta}</div></li>)}
            </ul>
          ) : <p className={styles.empty}>Nothing linked yet.</p>}
        </Card>
      </div>
    </div>
  )
}
