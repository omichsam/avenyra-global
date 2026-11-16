import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { createJob, employerJobs, updateJob } from '../../lib/jobsApi'
import { listCategories, ApiError } from '../../lib/api'
import type { Category } from '../../lib/types'
import type { JobInput, WorkType } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

const WORK_TYPES: WorkType[] = ['Full-time', 'Hybrid', 'Remote', 'Contract']
const EMPTY: JobInput = { title: '', sector_id: '', location: '', work_type: 'Full-time', salary_min: null, salary_max: null, description: '', requirements: [] }

// Create or edit a job ad. New jobs are saved unpaid, so an employer can post
// several and pay for them together at checkout.
export default function PostJobPage() {
  const { id } = useParams()
  const editing = !!id
  usePageMeta({ title: editing ? 'Edit job' : 'Post a job', noindex: true })
  const navigate = useNavigate()
  const [form, setForm] = useState<JobInput>(EMPTY)
  const [requirements, setRequirements] = useState('')
  const [sectors, setSectors] = useState<Category[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Which submit button was pressed: pay now, or save and add another job.
  const next = useRef<'checkout' | 'another'>('checkout')

  useEffect(() => { listCategories().then(setSectors).catch(() => {}) }, [])
  useEffect(() => {
    if (!id) return
    employerJobs().then((jobs) => {
      const job = jobs.find((j) => j.id === id)
      if (!job) { setError('Job not found.'); return }
      setForm({ title: job.title, sector_id: job.sector_id, location: job.location, work_type: job.work_type, salary_min: job.salary_min, salary_max: job.salary_max, description: job.description, requirements: job.requirements })
      setRequirements(job.requirements.join('\n'))
      setStatus(job.status)
    }).catch(() => setError('Could not load the job.'))
  }, [id])

  const set = <K extends keyof JobInput>(key: K, value: JobInput[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    if (form.salary_min && form.salary_max && form.salary_min > form.salary_max) { setError('The minimum salary is higher than the maximum.'); return }
    if (form.description.trim().length < 60) { setError('Add a fuller description (at least 60 characters) so candidates know what the role involves.'); return }
    setBusy(true)
    const payload = { ...form, requirements: requirements.split('\n').map((r) => r.trim()).filter(Boolean) }
    try {
      if (editing) {
        await updateJob(id!, payload)
        navigate(`/employer/jobs/${id}`)
        return
      }
      const job = await createJob(payload)
      if (next.current === 'checkout') navigate('/employer/checkout', { state: { added: job.title } })
      else { setSaved(job.title); setForm(EMPTY); setRequirements(''); window.scrollTo({ top: 0 }) }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the job.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.stack} style={{ maxWidth: 820 }}>
      <div className={common.pageHeader}>
        <div>
          <h1>{editing ? 'Edit job' : 'Post a job'}</h1>
          <p className={common.pageSubtitle}>{editing ? 'Update the details below.' : 'Describe the role. You’ll pay for it at checkout, where you can add more jobs first.'}</p>
        </div>
      </div>
      {saved && <p className={`${styles.notice} ${styles.noticeGood}`} role="status"><strong>“{saved}” saved.</strong> Add another job below, or <Link to="/employer/checkout" className={styles.linkBtn}>go to checkout</Link> to pay for everything you’ve posted.</p>}
      {status === 'rejected' && <p className={`${styles.notice} ${styles.noticeWarn}`}>This job wasn’t approved. Saving your changes sends it back to Avenyra for review; there’s no extra charge.</p>}

      <form className={common.panel} style={{ margin: 0 }} onSubmit={submit}>
        <div className={styles.formGrid}>
          <div className={`${common.field} ${styles.formFull}`}><label htmlFor="title">Job title</label><input id="title" required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="For example: Senior Accountant" /></div>
          <div className={common.field}><label htmlFor="sector">Sector</label>
            <select id="sector" required value={form.sector_id} onChange={(e) => set('sector_id', e.target.value)}>
              <option value="">Choose a sector</option>
              {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className={common.field}><label htmlFor="type">Work type</label>
            <select id="type" value={form.work_type} onChange={(e) => set('work_type', e.target.value as WorkType)}>
              {WORK_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className={common.field}><label htmlFor="loc">Location</label><input id="loc" required value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Nairobi, Mombasa, Remote…" /></div>
          <div className={common.field} />
          <div className={common.field}><label htmlFor="min">Minimum salary (KES a month)</label><input id="min" type="number" min={0} step={1000} value={form.salary_min ?? ''} onChange={(e) => set('salary_min', e.target.value ? Number(e.target.value) : null)} /></div>
          <div className={common.field}><label htmlFor="max">Maximum salary (KES a month)</label><input id="max" type="number" min={0} step={1000} value={form.salary_max ?? ''} onChange={(e) => set('salary_max', e.target.value ? Number(e.target.value) : null)} /></div>
          <div className={`${common.field} ${styles.formFull}`}><label htmlFor="desc">Description</label><textarea id="desc" rows={6} required value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What the role involves, who it reports to, and what success looks like." /></div>
          <div className={`${common.field} ${styles.formFull}`}><label htmlFor="req">Requirements (one per line)</label><textarea id="req" rows={4} value={requirements} onChange={(e) => setRequirements(e.target.value)} placeholder={'Degree in Finance or related field\nCPA (K) or ACCA'} /></div>
        </div>
        {error && <p className={common.errorText} role="alert">{error}</p>}
        <div className={styles.actions}>
          {editing ? (
            <button type="submit" className={common.primaryBtn} disabled={busy}>{busy ? 'Saving…' : status === 'rejected' ? 'Save and resubmit' : 'Save changes'}</button>
          ) : <>
            <button type="submit" className={common.primaryBtn} disabled={busy} onClick={() => { next.current = 'checkout' }}>{busy ? 'Saving…' : 'Save and go to checkout'}</button>
            <button type="submit" className={common.secondaryBtn} disabled={busy} onClick={() => { next.current = 'another' }}>Save and post another</button>
          </>}
          <Link to="/employer/jobs" className={styles.linkBtn}>Cancel</Link>
        </div>
      </form>
    </div>
  )
}
