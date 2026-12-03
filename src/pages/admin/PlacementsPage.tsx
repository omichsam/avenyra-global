import { useCallback, useEffect, useState } from 'react'
import styles from '../portal/portal.module.css'
import common from './admin-common.module.css'
import { OnboardingChecklist } from '../portal/ProcessWidgets'
import { StatRow, StatTile } from '../../components/charts/Charts'
import { adminPlacements } from '../../lib/jobsApi'
import type { Placement } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const DOCS = ['id', 'kra', 'nssf', 'sha', 'bank']
const stageOf = (p: Placement) => {
  const done = (k: string) => !!p.items.find((i) => i.key === k)?.done_at
  if (!DOCS.every(done)) return 'Waiting for documents'
  if (!done('verify')) return 'Ready to verify'
  if (!done('contract')) return 'Contract to issue'
  if (!done('sign')) return 'Waiting for signature'
  if (!done('payroll')) return 'Add to payroll'
  if (!done('start') || !done('equipment')) return 'Employer preparing'
  return 'Complete'
}

// Onboarding tracker for every new hire (the outsourcing step after an offer
// is accepted). Staff tick Avenyra's steps; the hire and employer tick theirs.
export default function PlacementsPage() {
  usePageMeta({ title: 'Onboarding', noindex: true })
  const [list, setList] = useState<Placement[] | null>(null)
  const [filter, setFilter] = useState('')
  const load = useCallback(() => { adminPlacements().then(setList).catch(() => setList([])) }, [])
  useEffect(() => { load() }, [load])

  const all = list ?? []
  const stages = ['Waiting for documents', 'Ready to verify', 'Contract to issue', 'Waiting for signature', 'Add to payroll', 'Employer preparing', 'Complete']
  const count = (s: string) => all.filter((p) => stageOf(p) === s).length
  const shown = all.filter((p) => !filter || stageOf(p) === filter)

  return (
    <div className={styles.stack}>
      <div className={common.pageHeader}>
        <div><h1>Onboarding</h1><p className={common.pageSubtitle}>Every new hire from accepted offer to first day: documents, verification, contract, payroll and the employer’s preparation.</p></div>
      </div>
      <StatRow>
        <StatTile label="New hires onboarding" value={all.filter((p) => stageOf(p) !== 'Complete').length} hint={`${count('Complete')} fully onboarded`} />
        <StatTile label="Ready to verify" value={count('Ready to verify')} hint="Documents submitted" />
        <StatTile label="Contracts to issue" value={count('Contract to issue')} hint="Verified, no contract yet" />
        <StatTile label="Add to payroll" value={count('Add to payroll')} hint="Contract signed" />
      </StatRow>
      <div className={common.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={!filter} className={`${common.tab} ${!filter ? common.tabActive : ''}`} onClick={() => setFilter('')}>All ({all.length})</button>
        {stages.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={filter === s} className={`${common.tab} ${filter === s ? common.tabActive : ''}`} onClick={() => setFilter(s)}>{s} ({count(s)})</button>
        ))}
      </div>
      {list && shown.length === 0 && <p className={styles.empty}>No new hires at this stage.</p>}
      <div className={styles.itemList}>
        {shown.map((p) => (
          <div key={p.id}>
            <div className={styles.small} style={{ margin: '0 0 6px', fontWeight: 700, color: '#A84612' }}>{stageOf(p)}</div>
            <OnboardingChecklist placement={p} canTick={(owner) => owner === 'avenyra'} onChange={load} />
          </div>
        ))}
      </div>
    </div>
  )
}
