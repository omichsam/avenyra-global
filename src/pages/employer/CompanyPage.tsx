import { useEffect, useState, type FormEvent } from 'react'
import styles from '../portal/portal.module.css'
import common from '../admin/admin-common.module.css'
import { employerDashboard, updateEmployerProfile } from '../../lib/jobsApi'
import type { Employer } from '../../lib/jobsTypes'
import { usePageMeta } from '../../lib/usePageMeta'

export default function CompanyPage() {
  usePageMeta({ title: 'Company profile', noindex: true })
  const [form, setForm] = useState<Employer | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => { employerDashboard().then((d) => setForm(d.employer)).catch(() => {}) }, [])
  if (!form) return <p className={common.pageSubtitle}>Loading…</p>
  const set = (k: keyof Employer, v: string) => { setSaved(false); setForm({ ...form, [k]: v }) }

  async function save(e: FormEvent) {
    e.preventDefault()
    const { name, industry, size, location, website, about } = form!
    setForm(await updateEmployerProfile({ name, industry, size, location, website, about }))
    setSaved(true)
  }

  return (
    <div className={styles.stack} style={{ maxWidth: 820 }}>
      <div className={common.pageHeader}><div><h1>Company profile</h1><p className={common.pageSubtitle}>Shown to candidates on every job you post.</p></div></div>
      <form className={common.panel} style={{ margin: 0 }} onSubmit={save}>
        <div className={styles.formGrid}>
          <div className={common.field}><label htmlFor="n">Company name</label><input id="n" required value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
          <div className={common.field}><label htmlFor="i">Industry</label><input id="i" value={form.industry} onChange={(e) => set('industry', e.target.value)} /></div>
          <div className={common.field}><label htmlFor="s">Company size</label>
            <select id="s" value={form.size} onChange={(e) => set('size', e.target.value)}>
              {['1-10 staff', '11-50 staff', '51-200 staff', '201-500 staff', '500+ staff'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div className={common.field}><label htmlFor="l">Head office</label><input id="l" value={form.location} onChange={(e) => set('location', e.target.value)} /></div>
          <div className={`${common.field} ${styles.formFull}`}><label htmlFor="w">Website</label><input id="w" type="url" value={form.website ?? ''} onChange={(e) => set('website', e.target.value)} placeholder="https://" /></div>
          <div className={`${common.field} ${styles.formFull}`}><label htmlFor="a">About the company</label><textarea id="a" rows={4} value={form.about} onChange={(e) => set('about', e.target.value)} /></div>
        </div>
        {saved && <p className={common.successText} role="status">Saved.</p>}
        <button type="submit" className={common.primaryBtn}>Save profile</button>
      </form>
    </div>
  )
}
