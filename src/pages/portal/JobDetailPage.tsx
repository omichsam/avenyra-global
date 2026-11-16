import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import PublicShell from './PublicShell'
import { FeaturedBadge, JobStatusBadge, StageBadge } from './Badges'
import { ago, daysLeft, dateTime, initials, salary } from './portalFormat'
import { Stepper } from '../../components/charts/Charts'
import { applyToJob, getJob, listSavedJobs, moderateJob, saveJob, unsaveJob } from '../../lib/jobsApi'
import { ApiError } from '../../lib/api'
import { STAGE_LABEL, STAGE_ORDER, type Employer, type Job, type JobViewer } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'
import { useAuth } from '../../context/AuthContext'

type Loaded = { job: Job; employer: Employer; viewer: JobViewer; similar: Job[] }

// One job, personalised for whoever is looking: visitors are invited to sign
// up, applicants apply and track their application, the employer who posted
// it sees its numbers, and Avenyra staff can approve, reject or close it.
export default function JobDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [reason, setReason] = useState('')
  const [isSaved, setIsSaved] = useState(false)
  usePageMeta({ title: data ? `${data.job.title} at ${data.job.employer_name}` : 'Job', noindex: true })

  const load = useCallback(() => {
    getJob(id).then(setData).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load this job.'))
  }, [id])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (user?.role === 'applicant') listSavedJobs().then((ids) => setIsSaved(ids.includes(id))).catch(() => {})
  }, [id, user?.role])

  async function toggleSave() {
    const ids = isSaved ? await unsaveJob(id) : await saveJob(id)
    setIsSaved(ids.includes(id))
  }

  async function apply() {
    setBusy(true)
    setMessage('')
    try {
      await applyToJob(id)
      setMessage('Application sent. You can follow its progress here and on your dashboard.')
      load()
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'Could not apply.')
    } finally {
      setBusy(false)
    }
  }

  async function moderate(status: 'live' | 'rejected' | 'closed') {
    if (status === 'rejected' && !reason.trim()) { setMessage('Add a reason so the employer knows what to fix.'); return }
    setBusy(true)
    try {
      await moderateJob(id, status, reason.trim())
      setMessage(status === 'live' ? 'Approved. The job is now live on the jobs board.' : status === 'rejected' ? 'Rejected. The employer has been told why.' : 'Job closed.')
      setReason('')
      load()
    } finally {
      setBusy(false)
    }
  }

  if (error) return <PublicShell><p className="form-error" role="alert">{error}</p><Link to="/jobs" className={styles.linkBtn}>Back to jobs</Link></PublicShell>
  if (!data) return <PublicShell><p className={styles.muted}>Loading job…</p></PublicShell>

  const { job, employer, viewer, similar } = data
  const left = daysLeft(job)
  const mine = viewer.my_application
  const stageIndex = mine ? (mine.stage === 'rejected' ? -1 : STAGE_ORDER.indexOf(mine.stage)) : -1

  return (
    <PublicShell>
      <Link to="/jobs" className={styles.linkBtn}>← All jobs</Link>
      <div className={styles.jobHeader} style={{ marginTop: 16 }}>
        <span className={styles.logo} aria-hidden="true">{initials(job.employer_name)}</span>
        <div>
          <h1>{job.title}</h1>
          <div className={styles.muted}>{job.employer_name} · {employer.industry}</div>
          <div className={styles.facts}>
            {job.status !== 'live' && <JobStatusBadge status={job.status} />}
            {job.plan === 'featured' && <FeaturedBadge />}
            <span className={styles.fact}>{job.location}</span>
            <span className={styles.fact}>{job.work_type}</span>
            <span className={styles.fact}>{job.sector_name}</span>
            <span className={styles.fact}>{salary(job)}</span>
            {job.published_at && <span className={styles.fact}>Posted {ago(job.published_at).toLowerCase()}</span>}
            {left !== null && job.status === 'live' && <span className={styles.fact}>{left} days left to apply</span>}
          </div>
        </div>
      </div>

      <div className={styles.mainAside}>
        <article className={`${common.panel} ${styles.prose}`} style={{ margin: 0 }}>
          <h2 style={{ marginTop: 0 }}>About the role</h2>
          <p>{job.description || 'No description yet.'}</p>
          {job.requirements.length > 0 && <>
            <h2>What you’ll need</h2>
            <ul>{job.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
          </>}
          <h2>About {employer.name}</h2>
          <p>{employer.about}</p>
          <p className={styles.muted}>{employer.industry} · {employer.size} · {employer.location}</p>
        </article>

        <aside className={styles.asideCard}>
          <div className={common.panel} style={{ margin: 0 }}>
            {message && <p className={`${styles.notice} ${styles.noticeGood}`} role="status" style={{ marginTop: 0 }}>{message}</p>}

            {/* Visitor */}
            {!user && <>
              <h2>Interested?</h2>
              <p className={styles.muted}>Create a free applicant account to apply and track your application.</p>
              <Link to="/login" state={{ mode: 'signup' }} className={common.primaryBtn} style={{ display: 'inline-block', textDecoration: 'none' }}>Sign up to apply</Link>
              <p className={styles.small} style={{ marginTop: 14 }}>Hiring too? <Link to="/employers" className={styles.linkBtn}>Advertise your jobs</Link></p>
            </>}

            {/* Applicant */}
            {user?.role === 'applicant' && !mine && <>
              <h2>Apply for this job</h2>
              <p className={styles.muted}>We’ll send your Avenyra profile, CV and screening answers to {job.employer_name}.</p>
              <div className={styles.actions}>
                <button type="button" className={common.primaryBtn} onClick={apply} disabled={busy || !viewer.can_apply}>{busy ? 'Sending…' : 'Apply now'}</button>
                <button type="button" className={common.secondaryBtn} onClick={toggleSave} aria-pressed={isSaved}>{isSaved ? 'Saved ✓' : 'Save job'}</button>
              </div>
            </>}
            {user?.role === 'applicant' && mine && <>
              <h2>Your application</h2>
              <p style={{ margin: '0 0 12px' }}><StageBadge stage={mine.stage} /></p>
              {mine.stage === 'rejected'
                ? <p className={styles.muted}>{job.employer_name} has chosen other candidates for this role. Keep your profile up to date; similar roles are below.</p>
                : <Stepper steps={STAGE_ORDER.map((s) => ({ label: STAGE_LABEL[s] }))} current={stageIndex} />}
              <h2 style={{ marginTop: 18, fontSize: 15 }}>History</h2>
              <ol className={styles.timeline}>
                {[...mine.history].reverse().map((h) => (
                  <li key={h.at + h.stage}><div className={styles.tlTitle}>{STAGE_LABEL[h.stage]}</div><div className={styles.tlMeta}>{dateTime(h.at)} · {h.by}</div></li>
                ))}
              </ol>
            </>}

            {/* Employer */}
            {user?.role === 'employer' && viewer.is_owner && <>
              <h2>You posted this job</h2>
              <div className={styles.metricGrid}>
                <div className={styles.metric}><span>Views</span><strong>{job.views.toLocaleString()}</strong></div>
                <div className={styles.metric}><span>Applicants</span><strong>{job.applications}</strong></div>
              </div>
              {job.status === 'pending_payment' && <p className={`${styles.notice} ${styles.noticeWarn}`}>Pay for this listing to send it for approval. <Link to="/employer/checkout" className={styles.linkBtn}>Go to checkout</Link></p>}
              {job.status === 'pending_review' && <p className={styles.notice}>Paid and waiting for Avenyra to approve it. Most jobs are reviewed within a working day.</p>}
              {job.status === 'rejected' && <p className={`${styles.notice} ${styles.noticeWarn}`}><strong>Not approved:</strong> {job.rejection_reason} <Link to={`/employer/jobs/${job.id}/edit`} className={styles.linkBtn}>Edit and resubmit</Link></p>}
              <div className={styles.actions} style={{ marginTop: 12 }}>
                <Link to={`/employer/jobs/${job.id}`} className={common.primaryBtn}>Open job insights</Link>
                <Link to={`/employer/jobs/${job.id}/edit`} className={common.secondaryBtn}>Edit</Link>
              </div>
            </>}
            {user?.role === 'employer' && !viewer.is_owner && <>
              <h2>Viewing as an employer</h2>
              <p className={styles.muted}>This is how candidates see another company’s job ad.</p>
              <Link to="/employer/jobs/new" className={common.secondaryBtn}>Post your own job</Link>
            </>}

            {/* Avenyra staff */}
            {viewer.can_moderate && <>
              <h2>Moderation</h2>
              <p style={{ margin: '0 0 10px' }}><JobStatusBadge status={job.status} /></p>
              {job.status === 'pending_review' && <>
                <p className={styles.muted}>Paid by {job.employer_name}. Check the details, then approve or reject.</p>
                <div className={common.field}><label htmlFor="reason">Reason if rejecting</label><textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
                <div className={styles.actions}>
                  <button type="button" className={common.primaryBtn} onClick={() => moderate('live')} disabled={busy}>Approve and publish</button>
                  <button type="button" className={common.dangerBtn} onClick={() => moderate('rejected')} disabled={busy}>Reject</button>
                </div>
              </>}
              {job.status === 'live' && <button type="button" className={common.secondaryBtn} onClick={() => moderate('closed')} disabled={busy}>Close this job</button>}
              {job.status === 'rejected' && <p className={styles.muted}>Rejected: {job.rejection_reason}</p>}
              <p style={{ marginTop: 12 }}><Link to={`/admin/jobs/${job.id}`} className={styles.linkBtn}>Open job insights →</Link></p>
            </>}
          </div>

          {similar.length > 0 && (
            <div className={common.panel} style={{ margin: 0 }}>
              <h2>Similar jobs</h2>
              <ul className={styles.relatedList}>
                {similar.map((s) => <li key={s.id}><Link to={`/jobs/${s.id}`}>{s.title}</Link><div className={styles.small + ' ' + styles.muted}>{s.employer_name} · {s.location}</div></li>)}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </PublicShell>
  )
}
