import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './portal.module.css'
import common from '../admin/admin-common.module.css'
import PublicShell from './PublicShell'
import MobileCollapse from '../../components/MobileCollapse'
import { useAuth } from '../../context/AuthContext'
import { DEMO_TOKEN, isDemoSession, startDemo } from '../../lib/demo'
import { usePageMeta } from '../../lib/usePageMeta'
import type { UserRole } from '../../lib/types'

type Step = { title: string; detail: string; path: string }

const PROCESSES: Record<UserRole, { label: string; summary: string; steps: Step[] }> = {
  applicant: {
    label: 'Applicant',
    summary: 'Job seekers build one profile, apply to jobs, answer interviews and offers, and complete onboarding after a hire.',
    steps: [
      { title: 'Create an account and profile', detail: 'Career field, contact details, CV and screening answers.', path: '/apply' },
      { title: 'See your next steps', detail: 'A personal list of what to do: interviews to confirm, offers to answer, tasks left.', path: '/dashboard' },
      { title: 'Find jobs', detail: 'Search the board, save jobs and set alerts by sector and location.', path: '/jobs' },
      { title: 'Apply with one click', detail: 'Your profile goes to the employer; follow every stage change.', path: '/jobs/j-13' },
      { title: 'Confirm interviews', detail: 'Accept the time or ask to reschedule; the employer is notified.', path: '/dashboard' },
      { title: 'Accept an offer', detail: 'Salary and start date, accepted or declined from your dashboard.', path: '/dashboard' },
      { title: 'Complete onboarding', detail: 'ID, KRA PIN, NSSF, SHA, bank details, then sign your contract.', path: '/onboarding' },
    ],
  },
  employer: {
    label: 'Employer',
    summary: 'Companies create a portal, post and pay for jobs, interview and make offers, then prepare their new hires.',
    steps: [
      { title: 'Create an employer portal', detail: 'Company profile and login, free to set up.', path: '/employers' },
      { title: 'Post one or more jobs', detail: 'Saved as unpaid drafts until checkout.', path: '/employer/jobs/new' },
      { title: 'Pay at checkout', detail: 'M-Pesa or card; three or more jobs together get 10% off.', path: '/employer/checkout' },
      { title: 'Work your next steps', detail: 'Your dashboard lists what needs you: pay, schedule, decide, prepare.', path: '/employer/dashboard' },
      { title: 'Review and interview candidates', detail: 'Pipeline board per job; schedule interviews in two clicks.', path: '/employer/jobs/j-1' },
      { title: 'Send offers', detail: 'Salary and start date; the candidate replies on their dashboard.', path: '/employer/jobs/j-1' },
      { title: 'Prepare the first day', detail: 'Tick your onboarding steps: start date, induction, equipment.', path: '/employer/dashboard' },
    ],
  },
  admin: {
    label: 'Admin',
    summary: 'Avenyra staff keep quality high: approve job ads, support candidates, run onboarding and watch the market.',
    steps: [
      { title: 'Start from your work queue', detail: 'Approvals, documents to verify, contracts, payroll, follow-ups.', path: '/admin/dashboard' },
      { title: 'Approve or reject job ads', detail: 'Paid listings wait here until reviewed.', path: '/admin/jobs' },
      { title: 'Support applicants', detail: 'Profiles, CVs, answers and corrections.', path: '/admin/applicants' },
      { title: 'Run onboarding for new hires', detail: 'Verify documents, issue contracts, add to payroll.', path: '/admin/placements' },
      { title: 'Analyse sectors', detail: 'Demand against supply, competition and pay.', path: '/admin/insights' },
      { title: 'Follow user journeys', detail: 'How each person arrived and every step since.', path: '/admin/journeys' },
      { title: 'Shape the application', detail: 'Career fields and screening questions.', path: '/admin/builder' },
    ],
  },
  superadmin: {
    label: 'Superadmin',
    summary: 'Everything an admin does, plus the business view: revenue, growth, employers, staff and site content.',
    steps: [
      { title: 'Read the business overview', detail: 'Revenue growth, sign-ups, hiring funnel and decisions waiting.', path: '/superadmin/overview' },
      { title: 'Track revenue', detail: 'Payments by week, plan, method and employer.', path: '/superadmin/revenue' },
      { title: 'Manage employers', detail: 'Spend and activity per company; suspend if needed.', path: '/superadmin/employers' },
      { title: 'Manage staff and roles', detail: 'Create admins, change roles, deactivate accounts.', path: '/superadmin/users' },
      { title: 'Edit site content', detail: 'FAQ and leadership on the homepage.', path: '/superadmin/settings' },
    ],
  },
}

const PHASES = ['1. Join', '2. Post and pay', '3. Review and publish', '4. Apply and screen', '5. Interview and offer', '6. Onboard and report']
const LANES: { role: string; cells: (string | null)[] }[] = [
  { role: 'Employer', cells: ['Creates an employer portal', 'Posts jobs, then pays by M-Pesa or card', null, 'Reviews applicants in the pipeline', 'Schedules interviews, sends offers', 'Prepares the first day; sees hires and spend'] },
  { role: 'Admin', cells: [null, null, 'Approves the paid job or rejects it with a reason', 'Screens candidates alongside the employer', 'Chases unanswered offers', 'Verifies documents, issues contract, adds to payroll'] },
  { role: 'Applicant', cells: ['Creates an account and profile', null, 'Sees the job once approved; saves it or sets an alert', 'Applies; follows every stage change', 'Confirms the interview; accepts the offer', 'Uploads documents and signs the contract'] },
  { role: 'Superadmin', cells: ['Sets up staff and roles', 'Sees each payment in revenue', null, null, null, 'Reviews revenue, growth and the hiring funnel'] },
]

const HANDOFFS = [
  'Employer pays → the job lands in the admin approval queue',
  'Admin approves → the job goes live for applicants on the jobs board',
  'A matching job goes live → applicants with that alert see it in their next steps',
  'Applicant applies → the candidate appears in the employer’s pipeline',
  'Employer schedules an interview → the applicant is notified and confirms',
  'Employer sends an offer → the applicant accepts or declines on their dashboard',
  'Applicant accepts → marked hired; onboarding starts for all three parties',
  'New hire submits documents → Avenyra verifies, issues the contract and sets up payroll',
  'Every payment → superadmin revenue and employer billing',
  'Every action → notifications to the right people and the team activity feed',
]

// The process library: each process, its steps, and who does each step.
const LIBRARY: { name: string; purpose: string; steps: [string, string][] }[] = [
  { name: 'Employer sign-up and job posting', purpose: 'Companies join and describe the roles they’re hiring for.', steps: [['Employer', 'Creates a portal: company profile and login'], ['Employer', 'Posts one or more jobs as drafts'], ['System', 'Checks salary range and description length before saving']] },
  { name: 'Payment and approval', purpose: 'Only paid, reviewed jobs reach the board.', steps: [['Employer', 'Chooses a plan and pays by M-Pesa or card'], ['System', 'Applies 10% off for three or more jobs; issues a receipt'], ['Admin', 'Approves the job, or rejects it with a reason'], ['Employer', 'Edits and resubmits a rejected job at no extra charge']] },
  { name: 'Applying and screening', purpose: 'Candidates apply once; employers and Avenyra screen together.', steps: [['Applicant', 'Applies with their saved profile'], ['Employer', 'Moves candidates to screening or shortlisted'], ['Admin', 'Screens alongside, supporting the employer'], ['Applicant', 'Sees each stage change, who made it and when']] },
  { name: 'Interview scheduling', purpose: 'Interviews are booked and confirmed in the portal, not over email chains.', steps: [['Employer', 'Schedules date, time, format and details'], ['Applicant', 'Confirms, or asks to reschedule with preferred times'], ['Employer', 'Reschedules if asked; sees confirmations'], ['Admin', 'Sees every interview in the next two days']] },
  { name: 'Offer and acceptance', purpose: 'Clear offers with salary and start date, answered in one place.', steps: [['Employer', 'Sends an offer after the interview'], ['Applicant', 'Accepts or declines from their dashboard'], ['System', 'Accepting marks the candidate hired and starts onboarding'], ['Admin', 'Chases offers with no reply after three days']] },
  { name: 'Onboarding after hire', purpose: 'Avenyra’s outsourcing step: getting the new hire legally employed and ready.', steps: [['New hire', 'Uploads ID, KRA PIN, NSSF, SHA and bank details'], ['Admin', 'Verifies the documents'], ['Admin', 'Issues the employment contract'], ['New hire', 'Signs the contract'], ['Admin', 'Adds them to payroll'], ['Employer', 'Confirms start date, induction and equipment']] },
  { name: 'Notifications and alerts', purpose: 'Everyone hears about what affects them, as it happens.', steps: [['System', 'Sends a notification for each approval, payment, stage change, interview, offer and onboarding step'], ['Applicant', 'Sets job alerts by sector and location'], ['Everyone', 'Reads them from the bell in every portal']] },
  { name: 'Analytics and oversight', purpose: 'Staff and leadership see how the market and the business are doing.', steps: [['Admin', 'Sector analysis: demand, competition, conversion, pay'], ['Admin', 'User journeys: how each person arrived and progressed'], ['Superadmin', 'Business overview: revenue growth, sign-ups, funnel, decisions'], ['Superadmin', 'Revenue and employers: payments and accounts']] },
]

// How the four users interact, and each user's process, with links that open
// the matching screen in the demo.
export default function HowItWorksPage() {
  usePageMeta({ title: 'How the portal works', noindex: true })
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState<UserRole>('employer')
  const canTry = !isAuthenticated || isDemoSession()
  const proc = PROCESSES[role]

  // Opens the step as this role in the demo. Creating an employer portal is
  // shown signed out, so that one just navigates.
  function tryIt(path: string) {
    if (path !== '/employers') login(DEMO_TOKEN, startDemo(role))
    navigate(path)
  }

  return (
    <PublicShell>
      <div className={styles.pageIntro}>
        <span className={styles.eyebrow}>How the portal works</span>
        <h1>Four users, one hiring flow</h1>
        <p>Employers advertise, interview and hire; Avenyra approves, supports and onboards; applicants apply, interview and start work; the superadmin oversees the business. Here’s how they connect, from first visit to first day.</p>
      </div>

      <h2 style={{ marginBottom: 12 }}>Who does what, and when</h2>
      <div className={styles.lanesWrap}>
        <div className={styles.lanes}>
          <div />
          {PHASES.map((p) => <div key={p} className={styles.laneHead}>{p}</div>)}
          {LANES.map((lane) => (
            <div key={lane.role} style={{ display: 'contents' }}>
              <div className={styles.laneHead} style={{ background: '#F2F0F7', color: '#271E60' }}>{lane.role}</div>
              {lane.cells.map((c, i) => <div key={i} className={`${styles.laneStep} ${c ? '' : styles.laneEmpty}`}>{c ?? ''}</div>)}
            </div>
          ))}
        </div>
      </div>

      <h2 style={{ margin: '36px 0 12px' }}>Handoffs between users</h2>
      <MobileCollapse variant="peek" label="Show all handoffs" total={HANDOFFS.length}>
        <ol className={styles.flow}>
          {HANDOFFS.map((h) => {
            const [action, result] = h.split(' → ')
            return <li key={h}><div><strong>{action}</strong><span>{result}</span></div><span /></li>
          })}
        </ol>
      </MobileCollapse>

      <h2 style={{ margin: '36px 0 12px' }}>Each user’s process</h2>
      <div className={styles.roleTabs} role="tablist">
        {(Object.keys(PROCESSES) as UserRole[]).map((r) => (
          <button key={r} type="button" role="tab" aria-selected={role === r} className={`${styles.roleTab} ${role === r ? styles.roleTabActive : ''}`} onClick={() => setRole(r)}>{PROCESSES[r].label}</button>
        ))}
      </div>
      <p className={styles.muted} style={{ marginTop: 0 }}>{proc.summary}</p>
      <ol className={styles.flow}>
        {proc.steps.map((s) => (
          <li key={s.title}>
            <div><strong>{s.title}</strong><span>{s.detail}</span></div>
            {canTry ? <button type="button" className={common.secondaryBtn} onClick={() => tryIt(s.path)}>Try it</button> : <span />}
          </li>
        ))}
      </ol>
      {!canTry && <p className={styles.small + ' ' + styles.muted}>Log out to try each step in the demo.</p>}

      <h2 style={{ margin: '36px 0 6px' }}>Process library</h2>
      <p className={styles.muted} style={{ marginTop: 0 }}>Every process in the portal, its steps, and who does each one.</p>
      <div className={styles.library}>
        {LIBRARY.map((proc, i) => (
          <details key={proc.name} className={styles.libItem} open={i < 2}>
            <summary><span className={styles.libNum}>{i + 1}</span><span><strong>{proc.name}</strong><span>{proc.purpose}</span></span></summary>
            <ol className={styles.libSteps}>
              {proc.steps.map(([who, what], k) => (
                <li key={k}><span className={styles.libWho}>{who}</span><span>{what}</span></li>
              ))}
            </ol>
          </details>
        ))}
      </div>
    </PublicShell>
  )
}
