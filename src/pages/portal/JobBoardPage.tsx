import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import styles from './portal.module.css'
import PublicShell from './PublicShell'
import MobileCollapse from '../../components/MobileCollapse'
import { FeaturedBadge } from './Badges'
import { ago, initials, salary } from './portalFormat'
import { listJobs } from '../../lib/jobsApi'
import { listCategories, ApiError } from '../../lib/api'
import type { Job } from '../../lib/jobsTypes'
import type { Category } from '../../lib/types'
import { usePageMeta } from '../../lib/usePageMeta'
import { useAuth } from '../../context/AuthContext'

const WORK_TYPES = ['Full-time', 'Hybrid', 'Remote', 'Contract']


// Public jobs board: search and filters live in the URL so results can be shared.
export default function JobBoardPage() {
  usePageMeta({ title: 'Jobs in Kenya', description: 'Browse open roles from employers hiring in Kenya through Avenyra Global.', noindex: true })
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [jobs, setJobs] = useState<Job[] | null>(null)
  const [sectors, setSectors] = useState<Category[]>([])
  const [error, setError] = useState('')
  const filters = useMemo(() => ({
    q: params.get('q') ?? '', sector: params.get('sector') ?? '', location: params.get('location') ?? '', type: params.get('type') ?? '',
  }), [params])

  const activeFilters = [filters.sector, filters.location, filters.type].filter(Boolean).length

  useEffect(() => { listCategories().then(setSectors).catch(() => {}) }, [])
  useEffect(() => {
    listJobs(filters).then(setJobs).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load jobs.'))
  }, [filters])

  function set(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return (
    <PublicShell>
      <div className={styles.pageIntro}>
        <span className={styles.eyebrow}>Jobs board</span>
        <h1>Find your next role in Kenya</h1>
        <p>Open roles from employers hiring through Avenyra Global, reviewed by our team before they go live.</p>
      </div>

      <div className={styles.filters} role="search">
        <input type="search" placeholder="Search job title or company" value={filters.q} onChange={(e) => set('q', e.target.value)} aria-label="Search jobs" />
        {/* On phones the three filters fold under one button; search stays visible. */}
        <MobileCollapse variant="contents" label={activeFilters ? `Filters · ${activeFilters} applied` : 'Filter by sector, location or type'}>
          <select value={filters.sector} onChange={(e) => set('sector', e.target.value)} aria-label="Sector">
            <option value="">All sectors</option>
            {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input placeholder="Location" value={filters.location} onChange={(e) => set('location', e.target.value)} aria-label="Location" />
          <select value={filters.type} onChange={(e) => set('type', e.target.value)} aria-label="Work type">
            <option value="">Any work type</option>
            {WORK_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </MobileCollapse>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      {jobs && (
        <>
          <div className={styles.resultsBar}>
            <span>{jobs.length} {jobs.length === 1 ? 'job' : 'jobs'} open</span>
            {!user && <span>Hiring? <Link to="/employers" className={styles.linkBtn}>Advertise a job</Link></span>}
            {user?.role === 'employer' && <Link to="/employer/jobs/new" className={styles.linkBtn}>Post a job</Link>}
          </div>
          {jobs.length ? (
            <ul className={styles.jobList}>
              {jobs.map((j) => (
                <li key={j.id}>
                  <Link to={`/jobs/${j.id}`} className={`${styles.jobCard} ${j.plan === 'featured' ? styles.jobCardFeatured : ''}`}>
                    <span className={styles.logo} aria-hidden="true">{initials(j.employer_name)}</span>
                    <span>
                      <span className={styles.jobTitle}>{j.title}{j.plan === 'featured' && <FeaturedBadge />}</span>
                      <span className={styles.jobMeta}>{j.employer_name} · {j.location} · {j.work_type} · {j.sector_name}</span>
                    </span>
                    <span className={styles.jobRight}>
                      <span className={styles.jobSalary}>{salary(j)}</span><br />
                      Posted {ago(j.published_at!).toLowerCase()}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>No jobs match these filters. Try a different sector or location.</p>
          )}
        </>
      )}
      {!jobs && !error && <p className={styles.muted}>Loading jobs…</p>}
    </PublicShell>
  )
}
