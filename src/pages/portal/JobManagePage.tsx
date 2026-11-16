import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import { JobStatusBadge, StageBadge } from './Badges'
import { daysLeft, longDate, salary, shortDate } from './portalFormat'
import { Card, ColumnChart, RankedBars, StatRow, StatTile } from '../../components/charts/Charts'
import { SERIES } from '../../components/charts/format'
import { jobInsights, jobProcess, moderateJob, moveApplication, scheduleInterview, sendOffer } from '../../lib/jobsApi'
import { InterviewCard, InterviewStatus, OfferCard, OnboardingChecklist } from './ProcessWidgets'
import { weekdayTime } from './portalFormat'
import { ApiError } from '../../lib/api'
import { STAGE_LABEL, STAGE_ORDER, type ApplicationStage, type Interview, type InterviewMode, type JobApplicationRecord, type JobInsights, type Offer, type Placement } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'
import { useAuth } from '../../context/AuthContext'

const ALL_STAGES: ApplicationStage[] = [...STAGE_ORDER, 'rejected']

// Insights and candidate pipeline for one job. Used by the employer who owns
// it (/employer/jobs/:id) and by Avenyra staff (/admin/jobs/:id).
export default function JobManagePage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const isStaff = user?.role === 'admin' || user?.role === 'superadmin'
  const [data, setData] = useState<JobInsights | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reason, setReason] = useState('')
  const [proc, setProc] = useState<{ interviews: Interview[]; offers: Offer[]; placements: Placement[] }>({ interviews: [], offers: [], placements: [] })
  // Dialog for scheduling an interview or sending an offer.
  const [dialog, setDialog] = useState<{ type: 'interview' | 'offer'; app: JobApplicationRecord } | null>(null)
  const [form, setForm] = useState({ date: '', time: '10:00', mode: 'Video call' as InterviewMode, location: '', salary: '', start: '' })
  const [dialogError, setDialogError] = useState('')
  usePageMeta({ title: data ? `${data.job.title}: insights` : 'Job insights', noindex: true })

  const load = useCallback(() => {
    jobInsights(id).then(setData).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load job insights.'))
    jobProcess(id).then(setProc).catch(() => {})
  }, [id])
  useEffect(() => { load() }, [load])

  async function move(appId: string, stage: ApplicationStage, name: string) {
    await moveApplication(appId, stage)
    setNotice(`${name} moved to ${STAGE_LABEL[stage]}. They’ll see the update on their dashboard.`)
    load()
  }
  function openDialog(type: 'interview' | 'offer', app: JobApplicationRecord) {
    const inTwoDays = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
    const inThreeWeeks = new Date(Date.now() + 21 * 86_400_000).toISOString().slice(0, 10)
    const mid = data?.job.salary_min && data.job.salary_max ? String(Math.round((data.job.salary_min + data.job.salary_max) / 2)) : ''
    setForm({ date: inTwoDays, time: '10:00', mode: 'Video call', location: '', salary: mid, start: inThreeWeeks })
    setDialogError('')
    setDialog({ type, app })
  }
  async function submitDialog() {
    if (!dialog) return
    setDialogError('')
    try {
      if (dialog.type === 'interview') {
        const fallback = form.mode === 'Video call' ? 'Video link sent by email' : form.mode === 'Phone' ? 'We will call your registered number' : data?.employer.location ?? ''
        await scheduleInterview(dialog.app.id, { at: new Date(`${form.date}T${form.time}`).toISOString(), mode: form.mode, location: form.location || fallback })
        setNotice(`Interview invitation sent to ${dialog.app.applicant_name}. They will confirm on their dashboard.`)
      } else {
        await sendOffer(dialog.app.id, { salary: Number(form.salary), start_date: form.start })
        setNotice(`Offer sent to ${dialog.app.applicant_name}. Accepting it starts their onboarding.`)
      }
      setDialog(null)
      load()
    } catch (e) {
      setDialogError(e instanceof ApiError ? e.message : 'Could not send.')
    }
  }

  async function moderate(status: 'live' | 'rejected' | 'closed') {
    if (status === 'rejected' && !reason.trim()) { setNotice('Add a reason so the employer knows what to fix.'); return }
    await moderateJob(id, status, reason.trim())
    setNotice(status === 'live' ? 'Approved and published.' : status === 'rejected' ? 'Rejected; the employer can edit and resubmit.' : 'Job closed.')
    setReason('')
    load()
  }

  if (error) return <p className={common.errorText}>{error}</p>
  if (!data) return <p className={common.pageSubtitle}>Loading job insights…</p>

  const { job, funnel, stages, applicants, daily, sources } = data
  const conversion = job.views ? Math.round((job.applications / job.views) * 1000) / 10 : 0
  const shortlisted = funnel.find((f) => f.label === 'Shortlisted')?.value ?? 0
  const hired = funnel.find((f) => f.label === 'Hired')?.value ?? 0
  const left = daysLeft(job)
  const back = isStaff ? '/admin/jobs' : '/employer/jobs'

  return (
    <div className={styles.stack}>
      <Link to={back} className={styles.linkBtn}>← {isStaff ? 'All job ads' : 'My jobs'}</Link>
      <div className={common.pageHeader}>
        <div>
          <h1>{job.title}</h1>
          <p className={common.pageSubtitle}>
            {job.employer_name} · {job.location} · {job.work_type} · {salary(job)} &nbsp;<JobStatusBadge status={job.status} />
          </p>
        </div>
        <div className={styles.actions}>
          {job.status === 'live' && <Link to={`/jobs/${job.id}`} className={common.secondaryBtn}>View public page</Link>}
          {!isStaff && job.status !== 'closed' && <Link to={`/employer/jobs/${job.id}/edit`} className={common.secondaryBtn}>Edit job</Link>}
          {!isStaff && job.status === 'pending_payment' && <Link to="/employer/checkout" className={common.primaryBtn}>Pay to publish</Link>}
        </div>
      </div>

      {notice && <p className={`${styles.notice} ${styles.noticeGood}`} role="status">{notice}</p>}
      {job.status === 'rejected' && <p className={`${styles.notice} ${styles.noticeWarn}`}><strong>Not approved:</strong> {job.rejection_reason}</p>}
      {isStaff && job.status === 'pending_review' && (
        <div className={`${styles.notice}`}>
          <strong>Waiting for approval.</strong> Paid by {job.employer_name}. Approve to publish it on the jobs board, or reject with a reason.
          <div className={common.field} style={{ marginTop: 10 }}><label htmlFor="reason">Reason if rejecting</label><textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          <div className={styles.actions}>
            <button type="button" className={common.primaryBtn} onClick={() => moderate('live')}>Approve and publish</button>
            <button type="button" className={common.dangerBtn} onClick={() => moderate('rejected')}>Reject</button>
          </div>
        </div>
      )}

      <StatRow>
        <StatTile label="Views" value={job.views.toLocaleString()} hint={job.published_at ? `Since ${longDate(job.published_at)}` : 'Not published yet'} />
        <StatTile label="Applicants" value={job.applications} hint="Applied through Avenyra" />
        <StatTile label="View to apply" value={`${conversion}%`} hint="Share of viewers who applied" />
        <StatTile label="Shortlisted or further" value={shortlisted} hint={`${job.applications ? Math.round((shortlisted / job.applications) * 100) : 0}% of applicants`} />
        <StatTile label="Hired" value={hired} hint={left !== null && job.status === 'live' ? `${left} days left on listing` : job.status === 'closed' ? 'Listing closed' : 'Listing not live'} />
      </StatRow>

      <Card title="Daily views" subtitle="Last 14 days">
        <ColumnChart
          buckets={daily.map((d) => ({ key: d.day, tick: shortDate(d.day), title: longDate(d.day), values: [d.views] }))}
          series={[{ name: 'Views', color: SERIES[0] }]}
          ariaLabel="Job views per day for the last 14 days"
          tableHeading="Day"
          height={200}
        />
      </Card>

      <div className={styles.twoCol}>
        <Card title="Hiring funnel" subtitle="From viewing the ad to being hired">
          <RankedBars rows={funnel.map((f, i) => ({ label: f.label, value: f.value, note: i === 0 ? undefined : `${funnel[0].value ? Math.round((f.value / funnel[0].value) * 1000) / 10 : 0}% of views` }))} />
        </Card>
        <Card title="Where applicants came from" subtitle="How they first found Avenyra">
          {sources.length ? <RankedBars rows={sources.map((s) => ({ label: s.name, value: s.count }))} /> : <p className={styles.empty}>No applicants yet.</p>}
        </Card>
      </div>

      <Card title="Candidate pipeline" subtitle="Move candidates between stages; they see each change on their dashboard">
        {applicants.length ? (
          <div className={styles.board}>
            {ALL_STAGES.map((stage) => {
              const inStage = applicants.filter((a) => a.stage === stage)
              const count = stages.find((s) => s.stage === stage)?.count ?? 0
              return (
                <div key={stage} className={styles.column}>
                  <div className={styles.columnHead}><span>{STAGE_LABEL[stage]}</span><span>{count}</span></div>
                  {inStage.map((a) => (
                    <div key={a.id} className={styles.candidate}>
                      <strong>{isStaff ? <Link to={`/admin/journeys/${a.applicant_id}`}>{a.applicant_name}</Link> : a.applicant_name}</strong>
                      <span className={styles.muted}>{a.applicant_location ?? 'Location not given'} · applied {shortDate(a.applied_at)}</span>
                      <select aria-label={`Move ${a.applicant_name}`} value={a.stage} onChange={(e) => move(a.id, e.target.value as ApplicationStage, a.applicant_name)}>
                        {ALL_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                      </select>
                      <CandidateProcess app={a} proc={proc} onInterview={() => openDialog('interview', a)} onOffer={() => openDialog('offer', a)} />
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        ) : (
          <p className={styles.empty}>No applicants yet. {job.status === 'live' ? 'Featured listings get about twice the views.' : 'Applicants appear once the job is live.'}</p>
        )}
      </Card>

      {proc.interviews.length > 0 && (
        <Card title="Interviews" subtitle="Newest first; candidates confirm on their dashboard">
          <div className={styles.itemList}>
            {[...proc.interviews].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime()).map((i) => <InterviewCard key={i.id} iv={i} viewer="staff" />)}
          </div>
        </Card>
      )}

      {proc.offers.length > 0 && (
        <Card title="Offers" subtitle="Accepted offers move the candidate to Hired and start onboarding">
          <div className={styles.itemList}>{proc.offers.map((o) => <OfferCard key={o.id} offer={o} viewer={isStaff ? 'staff' : 'employer'} />)}</div>
        </Card>
      )}

      {proc.placements.length > 0 && (
        <Card title="Onboarding new hires" subtitle={isStaff ? 'Tick Avenyra steps as you complete them' : 'Tick your steps to prepare their first day'}>
          <div className={styles.itemList}>
            {proc.placements.map((p) => <OnboardingChecklist key={p.id} placement={p} canTick={(owner) => (isStaff ? owner === 'avenyra' : owner === 'employer')} />)}
          </div>
        </Card>
      )}

      {dialog && (
        <div className={common.modalOverlay} role="dialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => { if (e.target === e.currentTarget) setDialog(null) }}>
          <div className={common.modal}>
            <h2 id="dlg-title">{dialog.type === 'interview' ? `Schedule an interview with ${dialog.app.applicant_name}` : `Send an offer to ${dialog.app.applicant_name}`}</h2>
            <p className={styles.small + ' ' + styles.muted}>{job.title}. {dialog.type === 'interview' ? 'They get a notification and confirm on their dashboard.' : 'They can accept or decline on their dashboard.'}</p>
            <div className={styles.modalForm}>
              {dialog.type === 'interview' ? <>
                <div className={styles.twoCol} style={{ gap: 10 }}>
                  <div className={common.field}><label htmlFor="d-date">Date</label><input id="d-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
                  <div className={common.field}><label htmlFor="d-time">Time</label><input id="d-time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
                </div>
                <div className={common.field}><label htmlFor="d-mode">Format</label>
                  <select id="d-mode" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as InterviewMode })}>
                    <option>Video call</option><option>In person</option><option>Phone</option>
                  </select>
                </div>
                <div className={common.field}><label htmlFor="d-loc">{form.mode === 'In person' ? 'Address' : 'Details for the candidate'}</label><input id="d-loc" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder={form.mode === 'Video call' ? 'Meeting link, or sent by email' : form.mode === 'Phone' ? 'Who will call' : 'Office address and who to ask for'} /></div>
              </> : <>
                <div className={common.field}><label htmlFor="d-sal">Monthly salary (KES)</label><input id="d-sal" type="number" min={1000} step={1000} value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></div>
                <div className={common.field}><label htmlFor="d-start">Start date</label><input id="d-start" type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></div>
              </>}
            </div>
            {dialogError && <p className={common.errorText} role="alert">{dialogError}</p>}
            <div className={common.modalActions}>
              <button type="button" className={common.secondaryBtn} onClick={() => setDialog(null)}>Cancel</button>
              <button type="button" className={common.primaryBtn} onClick={submitDialog}>{dialog.type === 'interview' ? 'Send invitation' : 'Send offer'}</button>
            </div>
          </div>
        </div>
      )}

      {applicants.length > 0 && (
        <Card title="All applicants" subtitle="Most advanced first">
          <div className={common.tableWrap} style={{ border: 'none' }}>
            <table className={common.table}>
              <thead><tr><th>Name</th><th>Location</th><th>Stage</th><th>Applied</th><th>Last update</th></tr></thead>
              <tbody>
                {applicants.map((a) => (
                  <tr key={a.id}>
                    <td>{isStaff ? <Link to={`/admin/journeys/${a.applicant_id}`}>{a.applicant_name}</Link> : a.applicant_name}</td>
                    <td>{a.applicant_location ?? 'Not given'}</td>
                    <td><StageBadge stage={a.stage} /></td>
                    <td>{shortDate(a.applied_at)}</td>
                    <td>{shortDate(a.history[a.history.length - 1].at)} by {a.history[a.history.length - 1].by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

// What's next for one candidate card: schedule, interview details, offer state.
function CandidateProcess({ app, proc, onInterview, onOffer }: {
  app: JobApplicationRecord; proc: { interviews: Interview[]; offers: Offer[]; placements: Placement[] }; onInterview: () => void; onOffer: () => void;
}) {
  const iv = proc.interviews.filter((i) => i.application_id === app.id).sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0]
  const offer = proc.offers.find((o) => o.application_id === app.id)
  const placement = proc.placements.find((p) => p.application_id === app.id)
  if (app.stage === 'screening' || app.stage === 'shortlisted') {
    return <button type="button" className={styles.cardAction} onClick={onInterview}>Schedule interview</button>
  }
  if (app.stage === 'interview') {
    return <>
      {iv && <div className={styles.cardMeta}>{weekdayTime(iv.at)} · <InterviewStatus status={iv.status} /></div>}
      <button type="button" className={styles.cardAction} onClick={onOffer}>Send offer</button>
      <button type="button" className={styles.cardActionQuiet} onClick={onInterview}>Reschedule</button>
    </>
  }
  if (app.stage === 'offer' && offer) return <div className={styles.cardMeta}>Offer KES {offer.salary.toLocaleString()} · {offer.status === 'sent' ? 'awaiting reply' : offer.status}</div>
  if (app.stage === 'hired' && placement) {
    const done = placement.items.filter((i) => i.done_at).length
    return <div className={styles.cardMeta}>Onboarding {done}/{placement.items.length}</div>
  }
  return null
}
