// Demo mode: the jobs marketplace (employers, job ads, payments, job
// applications, analytics and user journeys) answered from sample data.
// Called from lib/demo.ts, which passes in the shared demo context.

import type { ApplicantListItem, Category, User, UserRole } from './types';
import {
  STAGE_LABEL,
  STAGE_ORDER,
  type AcquisitionSource,
  type ApplicationStage,
  type Employer,
  type EmployerSummary,
  type Job,
  type JobApplicationRecord,
  type JobPlan,
  type JobStatus,
  type JourneyDetail,
  type JourneyEvent,
  type JourneySummary,
  type Payment,
  type PaymentMethod,
  type PlanInfo,
  type SectorInsight,
  type WorkType,
} from './jobsTypes';
import { handleProcesses, logActivity, notify, notifyStaff, PROCESS_NOT_HANDLED, seedProcesses, type ProcessStore } from './demoProcesses';

export const NOT_HANDLED = Symbol('not-handled');

export interface DemoContext {
  role: UserRole | 'visitor'; // visitor: signed out, browsing the public jobs board
  me: User;
  users: Record<UserRole, User>;
  sectors: Category[];
  applicants: ApplicantListItem[]; // includes the signed-in demo applicant
  now: number;
  daysAgo: (days: number, hour?: number) => string;
  newId: (prefix: string) => string;
  fail: (status: number, message: string) => never;
  setEmployerUser: (user: User) => void;
}

interface Req {
  method: string;
  path: string;
  seg: string[];
  params: URLSearchParams;
  data: Record<string, unknown>;
}

const DAY = 86_400_000;

// Deterministic pseudo-random numbers, so the sample data is stable.
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // Final avalanche mix, so near-identical inputs give unrelated outputs.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const PLANS: PlanInfo[] = [
  { id: 'standard', name: 'Standard', price: 7500, days: 30, perks: ['Listed on the Avenyra jobs board for 30 days', 'Applicant tracking in your portal', 'Views and application analytics'] },
  { id: 'featured', name: 'Featured', price: 15000, days: 30, perks: ['Everything in Standard', 'Pinned to the top of search results', 'Highlighted with a Featured badge', 'Matched to Avenyra’s talent pool'] },
];
const BULK_DISCOUNT_FROM = 3; // jobs paid together
const BULK_DISCOUNT = 0.1;

const SOURCES: AcquisitionSource[] = ['Google search', 'LinkedIn', 'Referral', 'Job board', 'Facebook', 'Direct'];
export const sourceFor = (userId: string): AcquisitionSource => SOURCES[Math.floor(hash(`src-${userId}`) * SOURCES.length)];

const REQUIREMENTS: Record<string, string[]> = {
  'c-fin': ['Degree in Finance, Accounting or related field', 'CPA (K) or ACCA, part or full', 'Strong Excel and accounting software skills', 'Working knowledge of KRA tax requirements'],
  'c-soft': ['Proven experience shipping production software', 'Comfortable with Git, code review and testing', 'Strong problem-solving and communication', 'Experience working with remote or distributed teams'],
  'c-cs': ['Excellent spoken and written English; Swahili an advantage', 'Patience and a calm, solution-focused approach', 'Comfortable with CRM and ticketing tools', 'Availability for shift work where required'],
  'c-hr': ['Degree in HR or related field; CHRP an advantage', 'Knowledge of the Employment Act and labour practice', 'Experience with recruitment and onboarding', 'Discretion with confidential information'],
  'c-sales': ['Track record of meeting or beating targets', 'Strong negotiation and presentation skills', 'Experience with CRM and pipeline reporting', 'Valid driving licence for field roles'],
  'c-ops': ['Experience in logistics, warehousing or operations', 'Strong planning and people-management skills', 'Comfortable with inventory and fleet systems', 'Health and safety awareness'],
};

// ---------- Seed data ----------

interface EmployerSeed extends Employer { contact_name: string; contact_email: string }

let seeded = false;
let employers: EmployerSeed[] = [];
let jobs: Job[] = [];
let payments: Payment[] = [];
let applications: JobApplicationRecord[] = [];
let jobViewsDaily: Record<string, number[]> = {}; // last 30 days, oldest first

function seed(ctx: DemoContext) {
  if (seeded) return;
  seeded = true;
  const { daysAgo } = ctx;
  const emp = (id: string, name: string, industry: string, size: string, location: string, contact: string, email: string, about: string, created: number, userId: string): EmployerSeed => ({
    id, name, industry, size, location, website: null, about, contact_user_id: userId, is_active: true, created_at: daysAgo(created), contact_name: contact, contact_email: email,
  });
  employers = [
    emp('e-1', 'Safari Fintech Ltd', 'Financial technology', '51-200 staff', 'Nairobi', ctx.users.employer.full_name, ctx.users.employer.email, 'Safari Fintech builds mobile payment and lending products used by small businesses across East Africa.', 75, ctx.users.employer.id),
    emp('e-2', 'Coastline Logistics', 'Logistics & transport', '201-500 staff', 'Mombasa', 'Hassan Ali', 'hassan.ali@coastline.co.ke', 'Coastline Logistics moves cargo between the Port of Mombasa and inland depots, with a growing last-mile fleet.', 60, 'u-emp-2'),
    emp('e-3', 'Upande Software', 'Software', '11-50 staff', 'Nairobi', 'Ruth Chege', 'ruth@upande.dev', 'Upande Software is a product studio building web and mobile platforms for clients in Kenya and Europe.', 48, 'u-emp-3'),
    emp('e-4', 'Jamii Microfinance', 'Financial services', '201-500 staff', 'Nakuru', 'Paul Njoroge', 'p.njoroge@jamiimfi.co.ke', 'Jamii Microfinance offers savings and credit to farmers and small traders through 18 branches.', 41, 'u-emp-4'),
    emp('e-5', 'Kilele Retail Group', 'Retail', '500+ staff', 'Nairobi', 'Esther Wairimu', 'esther.w@kilele.co.ke', 'Kilele Retail runs supermarkets and convenience stores across the Rift Valley and Central Kenya.', 36, 'u-emp-5'),
    emp('e-6', 'Mwangaza Contact Centre', 'Business process outsourcing', '51-200 staff', 'Kisumu', 'Brian Ochieng', 'brian@mwangaza.co.ke', 'Mwangaza provides multilingual customer support for telecom, banking and e-commerce clients.', 30, 'u-emp-6'),
  ];

  const sectorName = (id: string) => ctx.sectors.find((s) => s.id === id)?.name ?? 'Other';
  const job = (id: string, employerId: string, title: string, sector: string, location: string, workType: WorkType, min: number, max: number, plan: JobPlan, status: JobStatus, createdDays: number, publishedDays: number | null, reason: string | null = null): Job => {
    const e = employers.find((x) => x.id === employerId)!;
    return {
      id, employer_id: employerId, employer_name: e.name, title, sector_id: sector, sector_name: sectorName(sector), location, work_type: workType,
      salary_min: min, salary_max: max,
      description: `${e.about} We’re looking for a ${title.toLowerCase()} to join our team in ${location}. You’ll work closely with the team lead, take ownership of day-to-day delivery, and help us keep growing responsibly.`,
      requirements: REQUIREMENTS[sector] ?? [], plan, status, rejection_reason: reason, views: 0, applications: 0,
      created_at: daysAgo(createdDays), published_at: publishedDays === null ? null : daysAgo(publishedDays, 9),
      expires_at: publishedDays === null ? null : new Date(ctx.now + (30 - publishedDays) * DAY).toISOString(),
    };
  };
  jobs = [
    job('j-1', 'e-1', 'Senior Accountant', 'c-fin', 'Nairobi', 'Full-time', 180000, 240000, 'featured', 'live', 21, 20),
    job('j-2', 'e-1', 'Backend Engineer (Python)', 'c-soft', 'Nairobi', 'Hybrid', 250000, 350000, 'standard', 'live', 13, 12),
    job('j-3', 'e-1', 'Customer Success Associate', 'c-cs', 'Nairobi', 'Full-time', 60000, 80000, 'standard', 'pending_payment', 1, null),
    job('j-4', 'e-1', 'HR Generalist', 'c-hr', 'Nairobi', 'Full-time', 120000, 150000, 'standard', 'pending_payment', 0, null),
    job('j-5', 'e-1', 'Product Marketing Lead', 'c-sales', 'Nairobi', 'Hybrid', 200000, 260000, 'standard', 'closed', 62, 60),
    job('j-6', 'e-2', 'Fleet Operations Supervisor', 'c-ops', 'Mombasa', 'Full-time', 90000, 120000, 'featured', 'live', 9, 8),
    job('j-7', 'e-2', 'Warehouse Coordinator', 'c-ops', 'Mombasa', 'Full-time', 55000, 70000, 'standard', 'live', 17, 16),
    job('j-8', 'e-2', 'Accounts Payable Officer', 'c-fin', 'Mombasa', 'Full-time', 70000, 90000, 'standard', 'pending_review', 1, null),
    job('j-9', 'e-3', 'Frontend Developer (React)', 'c-soft', 'Anywhere in Kenya', 'Remote', 200000, 280000, 'standard', 'live', 6, 5),
    job('j-10', 'e-3', 'QA Engineer', 'c-soft', 'Nairobi', 'Contract', 150000, 180000, 'standard', 'live', 26, 25),
    job('j-11', 'e-4', 'Credit Analyst', 'c-fin', 'Nakuru', 'Full-time', 90000, 120000, 'standard', 'live', 11, 10),
    job('j-12', 'e-4', 'Branch Customer Service Officer', 'c-cs', 'Nakuru', 'Full-time', 45000, 60000, 'standard', 'live', 4, 3),
    job('j-13', 'e-5', 'Regional Sales Manager', 'c-sales', 'Nairobi', 'Full-time', 180000, 220000, 'featured', 'live', 15, 14),
    job('j-14', 'e-5', 'Digital Marketing Specialist', 'c-sales', 'Nairobi', 'Hybrid', 110000, 140000, 'standard', 'pending_review', 0, null),
    job('j-15', 'e-5', 'Store Operations Manager', 'c-ops', 'Eldoret', 'Full-time', 0, 0, 'standard', 'rejected', 7, null, 'The salary range is missing and the description is too short. Please add both and resubmit.'),
    job('j-16', 'e-6', 'Contact Centre Agents (10 roles)', 'c-cs', 'Kisumu', 'Full-time', 35000, 45000, 'featured', 'live', 7, 6),
    job('j-17', 'e-6', 'Team Leader, Customer Experience', 'c-cs', 'Kisumu', 'Full-time', 70000, 90000, 'standard', 'live', 19, 18),
    job('j-18', 'e-6', 'Talent Acquisition Specialist', 'c-hr', 'Remote', 'Contract', 100000, 130000, 'standard', 'live', 10, 9),
  ];
  const j15 = jobs.find((j) => j.id === 'j-15')!;
  j15.salary_min = null;
  j15.salary_max = null;

  // One payment per paid job.
  const methods: PaymentMethod[] = ['M-Pesa', 'M-Pesa', 'Card'];
  payments = jobs
    .filter((j) => j.status !== 'pending_payment')
    .map((j, i) => {
      const paidAt = j.published_at ? new Date(time(j.published_at) - 0.4 * DAY).toISOString() : new Date(time(j.created_at) + 0.1 * DAY).toISOString();
      return {
        id: `pay-${i + 1}`, employer_id: j.employer_id, employer_name: j.employer_name, job_ids: [j.id], plan: j.plan,
        amount: PLANS.find((p) => p.id === j.plan)!.price, method: methods[i % methods.length],
        reference: ref(`ref-${j.id}`), status: 'paid' as const, created_at: paidAt,
      };
    });

  // Daily views since publishing (featured jobs get more).
  jobViewsDaily = {};
  for (const j of jobs) {
    const series = new Array(30).fill(0);
    if (j.published_at) {
      const liveDays = Math.min(30, Math.round((ctx.now - time(j.published_at)) / DAY));
      const base = j.plan === 'featured' ? 46 : 22;
      for (let d = 0; d < liveDays; d++) {
        const age = liveDays - d;
        const decay = j.status === 'closed' ? 0.4 : 1 / (1 + age / 18);
        series[29 - d] = Math.round(base * decay * (0.6 + hash(`${j.id}-${d}`) * 0.8));
      }
    }
    jobViewsDaily[j.id] = series;
    j.views = series.reduce((a, b) => a + b, 0);
  }

  // Job applications from the demo applicants, matched to their field.
  const open = jobs.filter((j) => j.status === 'live' || j.status === 'closed');
  applications = [];
  ctx.applicants.forEach((a) => {
    const isMe = a.id === ctx.users.applicant.id;
    const sameField = open.filter((j) => j.sector_id === a.category_id);
    const pool = sameField.length ? sameField : open;
    const wanted = isMe ? 2 : 1 + Math.floor(hash(`n-${a.id}`) * Math.min(3, pool.length));
    const picked = [...pool].sort((x, y) => hash(`${a.id}-${x.id}`) - hash(`${a.id}-${y.id}`)).slice(0, wanted);
    picked.forEach((j, k) => {
      const earliest = Math.max(time(a.created_at) + 0.2 * DAY, time(j.published_at!) + 0.1 * DAY);
      if (earliest > ctx.now) return;
      const appliedAt = Math.min(ctx.now - 0.05 * DAY, earliest + hash(`t-${a.id}-${j.id}`) * 3 * DAY);
      const roll = hash(`stage-${a.id}-${j.id}`);
      let target: ApplicationStage = roll < 0.32 ? 'applied' : roll < 0.52 ? 'screening' : roll < 0.67 ? 'shortlisted' : roll < 0.79 ? 'interview' : roll < 0.85 ? 'offer' : roll < 0.91 ? 'hired' : 'rejected';
      if (isMe) target = k === 0 ? 'shortlisted' : 'applied';
      const e = employers.find((x) => x.id === j.employer_id)!;
      const history: { stage: ApplicationStage; at: string; by: string }[] = [{ stage: 'applied', at: new Date(appliedAt).toISOString(), by: a.full_name }];
      const steps = target === 'rejected' ? ['screening', 'rejected'] as ApplicationStage[] : STAGE_ORDER.slice(1, STAGE_ORDER.indexOf(target) + 1);
      let at = appliedAt;
      for (const stage of steps) {
        at = Math.min(ctx.now - 0.02 * DAY, at + (0.6 + hash(`${stage}-${a.id}-${j.id}`) * 2.4) * DAY);
        history.push({ stage, at: new Date(at).toISOString(), by: hash(`by-${stage}-${j.id}`) < 0.5 ? e.contact_name : 'Peter Otieno' });
      }
      applications.push({
        id: `ja-${applications.length + 1}`, job_id: j.id, job_title: j.title, employer_name: j.employer_name,
        applicant_id: a.id, applicant_name: a.full_name, applicant_location: a.location,
        stage: history[history.length - 1].stage, applied_at: history[0].at, history,
      });
    });
  });
  recount();
}

const time = (iso: string) => new Date(iso).getTime();
function ref(seedText: string) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 10 }, (_, i) => chars[Math.floor(hash(`${seedText}-${i}`) * chars.length)]).join('');
}
function recount() {
  for (const j of jobs) j.applications = applications.filter((a) => a.job_id === j.id).length;
}
const median = (values: number[]) => {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const stageRank = (s: ApplicationStage) => (s === 'rejected' ? 1 : STAGE_ORDER.indexOf(s));
const reached = (a: JobApplicationRecord, s: ApplicationStage) => a.history.some((h) => h.stage === s);
const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function lastDays(jobIds: string[], days: number, ctx: DemoContext) {
  return Array.from({ length: days }, (_, i) => {
    const offset = days - 1 - i;
    const key = dayKey(ctx.now - offset * DAY);
    return {
      day: key,
      views: jobIds.reduce((sum, id) => sum + (jobViewsDaily[id]?.[29 - offset] ?? 0), 0),
      applications: applications.filter((a) => jobIds.includes(a.job_id) && a.applied_at.slice(0, 10) === key).length,
    };
  });
}

function myEmployer(ctx: DemoContext) {
  return employers.find((e) => e.contact_user_id === ctx.me.id) ?? null;
}
function publicJob(j: Job): Job {
  return { ...j };
}
function liveJobs() {
  return jobs
    .filter((j) => j.status === 'live')
    .sort((a, b) => (a.plan === b.plan ? time(b.published_at!) - time(a.published_at!) : a.plan === 'featured' ? -1 : 1));
}

// ---------- Request handling ----------

// Live view of the data for lib/demoProcesses.ts (arrays are reassigned here).
const store: ProcessStore = {
  get jobs() { return jobs; },
  get applications() { return applications; },
  get employers() { return employers; },
  get payments() { return payments; },
};

export function handleJobs(req: Req, ctx: DemoContext): unknown {
  seed(ctx);
  seedProcesses(ctx, store);
  // Interviews, offers, onboarding, saved jobs, alerts, notifications and
  // personalised dashboards: lib/demoProcesses.ts
  const processResult = handleProcesses(req, ctx, store);
  if (processResult !== PROCESS_NOT_HANDLED) return processResult;
  const { method, path, seg, params, data } = req;
  const { role, me } = ctx;
  const isStaff = role === 'admin' || role === 'superadmin';

  if (path === '/plans') return PLANS;

  // ----- Public job board -----
  if (path === '/jobs' && method === 'GET') {
    const q = params.get('q')?.toLowerCase();
    const sector = params.get('sector');
    const location = params.get('location')?.toLowerCase();
    const type = params.get('type');
    return liveJobs()
      .filter((j) => !q || `${j.title} ${j.employer_name} ${j.sector_name}`.toLowerCase().includes(q))
      .filter((j) => !sector || j.sector_id === sector)
      .filter((j) => !location || j.location.toLowerCase().includes(location))
      .filter((j) => !type || j.work_type === type)
      .map(publicJob);
  }

  if (path === '/jobs/recommended') {
    if (role !== 'applicant') ctx.fail(403, 'Only applicants get recommendations.');
    const mine = ctx.applicants.find((a) => a.id === me.id);
    const applied = new Set(applications.filter((a) => a.applicant_id === me.id).map((a) => a.job_id));
    return liveJobs()
      .filter((j) => !applied.has(j.id))
      .sort((a, b) => Number(b.sector_id === mine?.category_id) - Number(a.sector_id === mine?.category_id))
      .slice(0, 4);
  }

  if (path === '/applications/me') {
    if (role !== 'applicant') ctx.fail(403, 'Not allowed.');
    return applications.filter((a) => a.applicant_id === me.id).sort((a, b) => time(b.applied_at) - time(a.applied_at));
  }

  if (seg[0] === 'jobs' && seg[1]) {
    const j = jobs.find((x) => x.id === seg[1]);
    if (!j) ctx.fail(404, 'This job doesn’t exist or has been removed.');
    const job = j!;
    const employer = employers.find((e) => e.id === job.employer_id)!;
    const isOwner = role === 'employer' && employer.contact_user_id === me.id;

    if (seg[2] === 'apply' && method === 'POST') {
      if (role !== 'applicant') ctx.fail(403, 'Sign in as an applicant to apply.');
      if (job.status !== 'live') ctx.fail(400, 'This job is no longer accepting applications.');
      if (applications.some((a) => a.job_id === job.id && a.applicant_id === me.id)) ctx.fail(400, 'You’ve already applied to this job.');
      const mine = ctx.applicants.find((a) => a.id === me.id);
      const record: JobApplicationRecord = {
        id: ctx.newId('ja'), job_id: job.id, job_title: job.title, employer_name: job.employer_name,
        applicant_id: me.id, applicant_name: me.full_name, applicant_location: mine?.location ?? null,
        stage: 'applied', applied_at: new Date().toISOString(), history: [{ stage: 'applied', at: new Date().toISOString(), by: me.full_name }],
      };
      applications.push(record);
      recount();
      notify(employer.contact_user_id, `New applicant: ${me.full_name}`, `Applied for ${job.title}`, `/employer/jobs/${job.id}`);
      return record;
    }

    if (seg[2] === 'insights') {
      if (!isOwner && !isStaff) ctx.fail(403, 'Only the employer and Avenyra staff can see job insights.');
      const apps = applications.filter((a) => a.job_id === job.id);
      const sourceCounts = new Map<string, number>();
      for (const a of apps) sourceCounts.set(sourceFor(a.applicant_id), (sourceCounts.get(sourceFor(a.applicant_id)) ?? 0) + 1);
      return {
        job: publicJob(job),
        employer,
        daily: lastDays([job.id], 14, ctx),
        funnel: [
          { label: 'Viewed the job', value: job.views },
          { label: 'Applied', value: apps.length },
          { label: 'Shortlisted', value: apps.filter((a) => reached(a, 'shortlisted')).length },
          { label: 'Interviewed', value: apps.filter((a) => reached(a, 'interview')).length },
          { label: 'Hired', value: apps.filter((a) => a.stage === 'hired').length },
        ],
        stages: [...STAGE_ORDER, 'rejected' as const].map((stage) => ({ stage, count: apps.filter((a) => a.stage === stage).length })),
        applicants: [...apps].sort((a, b) => stageRank(b.stage) - stageRank(a.stage) || time(b.applied_at) - time(a.applied_at)),
        sources: [...sourceCounts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      };
    }

    if (method === 'GET' && !seg[2]) {
      if (job.status !== 'live' && !isOwner && !isStaff) ctx.fail(404, 'This job isn’t open for applications.');
      if (!isOwner && !isStaff && job.status === 'live') {
        job.views++;
        jobViewsDaily[job.id][29]++;
      }
      const mine = role === 'applicant' ? applications.find((a) => a.job_id === job.id && a.applicant_id === me.id) ?? null : null;
      return {
        job: publicJob(job),
        employer,
        viewer: { my_application: mine, can_apply: role === 'applicant' && job.status === 'live' && !mine, is_owner: isOwner, can_moderate: isStaff },
        similar: liveJobs().filter((x) => x.sector_id === job.sector_id && x.id !== job.id).slice(0, 3),
      };
    }
  }

  // ----- Moving candidates (job owner or staff) -----
  if (seg[0] === 'job-applications' && seg[1] && method === 'PATCH') {
    const app = applications.find((a) => a.id === seg[1]);
    if (!app) ctx.fail(404, 'Application not found.');
    const job = jobs.find((j) => j.id === app!.job_id)!;
    const employer = employers.find((e) => e.id === job.employer_id)!;
    if (!isStaff && !(role === 'employer' && employer.contact_user_id === me.id)) ctx.fail(403, 'Not allowed.');
    const stage = data.stage as ApplicationStage;
    if (!STAGE_LABEL[stage]) ctx.fail(400, 'Unknown stage.');
    app!.stage = stage;
    app!.history = [...app!.history, { stage, at: new Date().toISOString(), by: me.full_name }];
    notify(app!.applicant_id, `${STAGE_LABEL[stage]}: ${app!.job_title}`, stage === 'rejected' ? `${app!.employer_name} has chosen other candidates.` : `${app!.employer_name} moved your application forward.`, `/jobs/${app!.job_id}`);
    logActivity(me.full_name, `moved ${app!.applicant_name} to ${STAGE_LABEL[stage]} for ${app!.job_title}`, `/admin/jobs/${app!.job_id}`);
    return app;
  }

  // ----- Employer portal -----
  if (path === '/employer/register' && method === 'POST') {
    const user: User = { id: ctx.newId('u-emp'), email: String(data.email), full_name: String(data.full_name), role: 'employer', is_active: true, created_at: new Date().toISOString() };
    const employer: EmployerSeed = {
      id: ctx.newId('e'), name: String(data.company), industry: String(data.industry), size: String(data.size), location: String(data.location),
      website: null, about: `${String(data.company)} is hiring through Avenyra Global.`, contact_user_id: user.id, is_active: true,
      created_at: new Date().toISOString(), contact_name: user.full_name, contact_email: user.email,
    };
    employers = [...employers, employer];
    ctx.setEmployerUser(user);
    notifyStaff(`New employer: ${employer.name}`, `${employer.industry} · ${employer.location} · ${user.full_name}`, `/admin/journeys/${user.id}`);
    notify(user.id, `Welcome to Avenyra, ${user.full_name.split(' ')[0]}`, 'Post your first job; you only pay when you publish.', '/employer/jobs/new');
    logActivity(user.full_name, `created an employer portal for ${employer.name}`, `/admin/journeys/${user.id}`);
    return { user, employer };
  }

  if (seg[0] === 'employer') {
    if (role !== 'employer') ctx.fail(403, 'Only employer accounts can use the employer portal.');
    const employer = myEmployer(ctx);
    if (!employer) ctx.fail(404, 'No employer profile found for this account.');
    const e = employer!;
    const mine = () => jobs.filter((j) => j.employer_id === e.id);

    if (path === '/employer/me') {
      if (method === 'PATCH') Object.assign(e, data);
      return e;
    }
    if (path === '/employer/dashboard') {
      const myJobs = mine();
      const ids = myJobs.map((j) => j.id);
      const apps = applications.filter((a) => ids.includes(a.job_id));
      return {
        employer: e,
        totals: {
          live: myJobs.filter((j) => j.status === 'live').length,
          pending_payment: myJobs.filter((j) => j.status === 'pending_payment').length,
          pending_review: myJobs.filter((j) => j.status === 'pending_review').length,
          views: myJobs.reduce((s, j) => s + j.views, 0),
          applications: apps.length,
          hired: apps.filter((a) => a.stage === 'hired').length,
          spend: payments.filter((p) => p.employer_id === e.id).reduce((s, p) => s + p.amount, 0),
        },
        jobs: [...myJobs].sort((a, b) => time(b.created_at) - time(a.created_at)),
        recent_applications: [...apps].sort((a, b) => time(b.history[b.history.length - 1].at) - time(a.history[a.history.length - 1].at)).slice(0, 6),
        daily: lastDays(ids, 14, ctx),
      };
    }
    if (path === '/employer/jobs' && method === 'GET') return [...mine()].sort((a, b) => time(b.created_at) - time(a.created_at));
    if (path === '/employer/jobs' && method === 'POST') {
      const sector = ctx.sectors.find((s) => s.id === data.sector_id);
      if (!data.title || !sector) ctx.fail(400, 'Add a job title and choose a sector.');
      const job: Job = {
        id: ctx.newId('j'), employer_id: e.id, employer_name: e.name, title: String(data.title), sector_id: sector!.id, sector_name: sector!.name,
        location: String(data.location || e.location), work_type: (data.work_type as WorkType) || 'Full-time',
        salary_min: (data.salary_min as number) ?? null, salary_max: (data.salary_max as number) ?? null,
        description: String(data.description ?? ''), requirements: (data.requirements as string[]) ?? [], plan: 'standard',
        status: 'pending_payment', rejection_reason: null, views: 0, applications: 0, created_at: new Date().toISOString(), published_at: null, expires_at: null,
      };
      jobs = [...jobs, job];
      jobViewsDaily[job.id] = new Array(30).fill(0);
      return job;
    }
    if (seg[1] === 'jobs' && seg[2]) {
      const job = mine().find((j) => j.id === seg[2]);
      if (!job) ctx.fail(404, 'Job not found.');
      if (method === 'DELETE') {
        if (job!.status !== 'pending_payment') ctx.fail(400, 'Only unpaid drafts can be deleted. Close the job instead.');
        jobs = jobs.filter((j) => j.id !== job!.id);
        return undefined;
      }
      if (method === 'PATCH') {
        const { status, ...fields } = data;
        Object.assign(job!, fields);
        if (fields.sector_id) job!.sector_name = ctx.sectors.find((s) => s.id === fields.sector_id)?.name ?? job!.sector_name;
        if (status === 'closed') job!.status = 'closed';
        if (job!.status === 'rejected' && !status) {
          job!.status = 'pending_review'; // edited after rejection: resubmitted
          job!.rejection_reason = null;
        }
        return job;
      }
    }
    if (path === '/employer/checkout' && method === 'POST') {
      const ids = (data.job_ids as string[]) ?? [];
      const plan = PLANS.find((p) => p.id === data.plan) ?? PLANS[0];
      const toPay = mine().filter((j) => ids.includes(j.id) && j.status === 'pending_payment');
      if (!toPay.length) ctx.fail(400, 'Choose at least one unpaid job.');
      if (data.method === 'M-Pesa' && !/^(\+?254|0)7\d{8}$/.test(String(data.phone ?? '').replace(/\s/g, ''))) ctx.fail(400, 'Enter a valid Safaricom number, for example 0712 345 678.');
      const gross = plan.price * toPay.length;
      const amount = Math.round(toPay.length >= BULK_DISCOUNT_FROM ? gross * (1 - BULK_DISCOUNT) : gross);
      const payment: Payment = {
        id: ctx.newId('pay'), employer_id: e.id, employer_name: e.name, job_ids: toPay.map((j) => j.id), plan: plan.id,
        amount, method: data.method as PaymentMethod, reference: ref(ctx.newId('ref')), status: 'paid', created_at: new Date().toISOString(),
      };
      payments = [...payments, payment];
      for (const j of toPay) {
        j.status = 'pending_review';
        j.plan = plan.id;
        notifyStaff(`Job awaiting approval: ${j.title}`, `Paid by ${e.name}`, `/admin/jobs/${j.id}`);
      }
      notify(me.id, `Payment received: KES ${amount.toLocaleString()}`, `Reference ${payment.reference} · ${toPay.length} ${toPay.length === 1 ? 'job' : 'jobs'} sent for approval`, '/employer/billing');
      logActivity(e.name, `paid KES ${amount.toLocaleString()} by ${payment.method}`, '/superadmin/revenue');
      return payment;
    }
    if (path === '/employer/payments') return payments.filter((p) => p.employer_id === e.id).sort((a, b) => time(b.created_at) - time(a.created_at));
    return ctx.fail(404, 'Not found.');
  }

  // ----- Admin -----
  if (seg[0] === 'admin' && (seg[1] === 'jobs' || seg[1] === 'insights')) {
    if (!isStaff) ctx.fail(403, 'Not allowed.');

    if (seg[1] === 'jobs' && !seg[2]) {
      const status = params.get('status');
      const order: JobStatus[] = ['pending_review', 'live', 'pending_payment', 'rejected', 'closed'];
      return jobs.filter((j) => !status || j.status === status).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || time(b.created_at) - time(a.created_at));
    }
    if (seg[1] === 'jobs' && seg[2] && method === 'PATCH') {
      const job = jobs.find((j) => j.id === seg[2]);
      if (!job) ctx.fail(404, 'Job not found.');
      const status = data.status as JobStatus;
      if (status === 'live') {
        job!.status = 'live';
        job!.published_at = new Date().toISOString();
        job!.expires_at = new Date(ctx.now + 30 * DAY).toISOString();
        job!.rejection_reason = null;
      } else if (status === 'rejected') {
        job!.status = 'rejected';
        job!.rejection_reason = String(data.reason || 'Please review the job details and resubmit.');
      } else if (status === 'closed') {
        job!.status = 'closed';
      }
      const owner = employers.find((x) => x.id === job!.employer_id)!;
      const verb = status === 'live' ? 'approved' : status === 'rejected' ? 'rejected' : 'closed';
      notify(owner.contact_user_id, status === 'live' ? `Approved and live: ${job!.title}` : status === 'rejected' ? `Not approved: ${job!.title}` : `Closed: ${job!.title}`, status === 'rejected' ? job!.rejection_reason ?? '' : status === 'live' ? 'Your job is now on the jobs board.' : 'Closed by Avenyra.', `/employer/jobs/${job!.id}`);
      logActivity(me.full_name, `${verb} ${job!.title} for ${owner.name}`, `/admin/jobs/${job!.id}`);
      return job;
    }

    if (path === '/admin/insights/sectors') {
      const sectors: SectorInsight[] = ctx.sectors.map((s) => {
        const sJobs = jobs.filter((j) => j.sector_id === s.id);
        const opened = sJobs.filter((j) => j.status === 'live' || j.status === 'closed');
        const apps = applications.filter((a) => sJobs.some((j) => j.id === a.job_id));
        const views = sJobs.reduce((sum, j) => sum + j.views, 0);
        const locs = new Map<string, number>();
        for (const j of sJobs) locs.set(j.location, (locs.get(j.location) ?? 0) + 1);
        const mids = sJobs.filter((j) => j.salary_min && j.salary_max).map((j) => (j.salary_min! + j.salary_max!) / 2);
        return {
          sector_id: s.id, sector: s.name, live_jobs: sJobs.filter((j) => j.status === 'live').length, total_jobs: sJobs.length,
          applications: apps.length, applicants_per_job: opened.length ? Math.round((apps.length / opened.length) * 10) / 10 : 0,
          views, conversion: views ? Math.round((apps.length / views) * 1000) / 10 : 0, hires: apps.filter((a) => a.stage === 'hired').length,
          median_salary: median(mids),
          top_locations: [...locs].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 3),
          talent_pool: ctx.applicants.filter((a) => a.category_id === s.id).length,
        };
      });
      return {
        sectors: sectors.sort((a, b) => b.applications - a.applications),
        totals: {
          jobs: jobs.length, live: jobs.filter((j) => j.status === 'live').length, applications: applications.length,
          hires: applications.filter((a) => a.stage === 'hired').length, views: jobs.reduce((s, j) => s + j.views, 0),
        },
      };
    }

    if (path === '/admin/insights/journeys') return allJourneys(ctx).map(summaryOf);
    if (seg[2] === 'journeys' && seg[3]) {
      const journey = allJourneys(ctx).find((j) => j.user_id === seg[3]);
      if (!journey) ctx.fail(404, 'User not found.');
      return journey;
    }
  }

  // ----- Superadmin -----
  if (path === '/superadmin/revenue') {
    if (role !== 'superadmin') ctx.fail(403, 'Not allowed.');
    const paid = payments.filter((p) => p.status === 'paid');
    const total = paid.reduce((s, p) => s + p.amount, 0);
    const monthStart = new Date(ctx.now);
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const group = (key: (p: Payment) => string) => {
      const m = new Map<string, number>();
      for (const p of paid) m.set(key(p), (m.get(key(p)) ?? 0) + p.amount);
      return [...m].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
    };
    return {
      total,
      this_month: paid.filter((p) => time(p.created_at) >= monthStart.getTime()).reduce((s, p) => s + p.amount, 0),
      payments_count: paid.length,
      average_order: paid.length ? Math.round(total / paid.length) : 0,
      by_week: Array.from({ length: 10 }, (_, i) => {
        const end = ctx.now - (9 - i) * 7 * DAY;
        const start = end - 7 * DAY;
        return { week: new Date(start).toISOString(), amount: paid.filter((p) => time(p.created_at) >= start && time(p.created_at) < end).reduce((s, p) => s + p.amount, 0) };
      }),
      by_plan: group((p) => PLANS.find((x) => x.id === p.plan)!.name),
      by_method: group((p) => p.method),
      by_employer: group((p) => p.employer_name),
      payments: [...paid].sort((a, b) => time(b.created_at) - time(a.created_at)),
      plans: PLANS,
    };
  }

  if (seg[0] === 'superadmin' && seg[1] === 'employers') {
    if (role !== 'superadmin') ctx.fail(403, 'Not allowed.');
    const summary = (e: EmployerSeed): EmployerSummary => {
      const eJobs = jobs.filter((j) => j.employer_id === e.id);
      return {
        ...e, jobs: eJobs.length, live_jobs: eJobs.filter((j) => j.status === 'live').length,
        applications: applications.filter((a) => eJobs.some((j) => j.id === a.job_id)).length,
        spend: payments.filter((p) => p.employer_id === e.id).reduce((s, p) => s + p.amount, 0),
      };
    };
    if (seg[2] && method === 'PATCH') {
      const e = employers.find((x) => x.id === seg[2]);
      if (!e) ctx.fail(404, 'Employer not found.');
      e!.is_active = Boolean(data.is_active);
      if (!e!.is_active) for (const j of jobs) if (j.employer_id === e!.id && j.status === 'live') j.status = 'closed';
      notify(e!.contact_user_id, e!.is_active ? 'Your employer account is active again' : 'Your employer account is suspended', e!.is_active ? 'You can post and publish jobs.' : 'Contact Avenyra to discuss reactivation.', '/employer/dashboard');
      logActivity(me.full_name, `${e!.is_active ? 'reactivated' : 'suspended'} ${e!.name}`, '/superadmin/employers');
      return summary(e!);
    }
    return employers.map(summary).sort((a, b) => b.spend - a.spend);
  }

  return NOT_HANDLED;
}

// ---------- User journeys ----------

const APPLICANT_STAGES = ['Discovered Avenyra', 'Created an account', 'Completed profile', 'Applied to a job', 'Shortlisted', 'Interviewed', 'Hired'];
const EMPLOYER_STAGES = ['Discovered Avenyra', 'Created employer portal', 'Posted a job', 'Paid for a listing', 'Job went live', 'Received applicants', 'Made a hire'];

function summaryOf(j: JourneyDetail): JourneySummary {
  const { user_id, name, email, role, source, first_seen, stage, stage_index, stage_count, last_activity } = j;
  return { user_id, name, email, role, source, first_seen, stage, stage_index, stage_count, last_activity };
}

function build(user: { id: string; name: string; email: string; role: UserRole }, stageLabels: string[], stageTimes: (string | null)[], events: JourneyEvent[], metrics: { label: string; value: string }[], related: JourneyDetail['related']): JourneyDetail {
  const sorted = [...events].sort((a, b) => time(a.at) - time(b.at));
  let idx = 0;
  stageTimes.forEach((t, i) => { if (t) idx = i; });
  return {
    user_id: user.id, name: user.name, email: user.email, role: user.role, source: sourceFor(user.id),
    first_seen: stageTimes[0] ?? sorted[0]?.at ?? new Date().toISOString(),
    stage: stageLabels[idx], stage_index: idx, stage_count: stageLabels.length,
    last_activity: sorted[sorted.length - 1]?.at ?? stageTimes[0] ?? new Date().toISOString(),
    stages: stageLabels.map((label, i) => ({ label, reached_at: stageTimes[i] })),
    events: sorted, metrics, related,
  };
}

const kes = (n: number) => `KES ${n.toLocaleString()}`;
const daysBetween = (a: string | null, b: string | null) => (a && b ? `${Math.max(0, Math.round(((time(b) - time(a)) / DAY) * 10) / 10)} days` : 'Not yet');

function allJourneys(ctx: DemoContext): JourneyDetail[] {
  const out: JourneyDetail[] = [];

  for (const a of ctx.applicants) {
    const source = sourceFor(a.id);
    const firstSeen = new Date(time(a.created_at) - (0.1 + hash(`fs-${a.id}`) * 4) * DAY).toISOString();
    const apps = applications.filter((x) => x.applicant_id === a.id).sort((x, y) => time(x.applied_at) - time(y.applied_at));
    const firstAt = (stage: ApplicationStage) => {
      const times = apps.flatMap((x) => x.history.filter((h) => h.stage === stage).map((h) => h.at)).sort();
      return times[0] ?? null;
    };
    const events: JourneyEvent[] = [
      { at: firstSeen, title: `Arrived from ${source}`, detail: source === 'Direct' ? 'Typed the address or used a bookmark' : `First visit to avenyraglobal.com via ${source}`, kind: 'acquisition' },
      { at: new Date(time(firstSeen) + 0.02 * DAY).toISOString(), title: 'Browsed the jobs board', detail: 'Viewed open roles before signing up', kind: 'acquisition' },
      { at: a.created_at, title: 'Created an applicant account', detail: a.email, kind: 'account' },
    ];
    if (a.category_name) events.push({ at: new Date(time(a.created_at) + 0.05 * DAY).toISOString(), title: `Chose ${a.category_name}`, detail: 'Career field set on the application', kind: 'account' });
    if (!a.is_active) events.push({ at: new Date(time(a.created_at) + 2 * DAY).toISOString(), title: 'Account deactivated', detail: 'Deactivated by Avenyra staff', kind: 'moderation' });
    if (a.submitted_at) events.push({ at: a.submitted_at, title: 'Completed and submitted profile', detail: 'Contact details, CV and screening answers', kind: 'application' });
    for (const x of apps) {
      for (const h of x.history) {
        events.push({
          at: h.at,
          title: h.stage === 'applied' ? `Applied: ${x.job_title}` : `${STAGE_LABEL[h.stage]} for ${x.job_title}`,
          detail: h.stage === 'applied' ? `At ${x.employer_name}` : `Moved by ${h.by}`,
          kind: h.stage === 'hired' || h.stage === 'rejected' ? 'outcome' : 'application',
        });
      }
    }
    const furthest = apps.reduce((best, x) => (stageRank(x.stage) > stageRank(best) ? x.stage : best), 'applied' as ApplicationStage);
    out.push(build(
      { id: a.id, name: a.full_name, email: a.email, role: 'applicant' },
      APPLICANT_STAGES,
      [firstSeen, a.created_at, a.submitted_at, apps[0]?.applied_at ?? null, firstAt('shortlisted'), firstAt('interview'), firstAt('hired')],
      events,
      [
        { label: 'Source', value: source },
        { label: 'Visit to sign-up', value: daysBetween(firstSeen, a.created_at) },
        { label: 'Sign-up to first application', value: daysBetween(a.created_at, apps[0]?.applied_at ?? null) },
        { label: 'Job applications', value: String(apps.length) },
        { label: 'Furthest stage', value: apps.length ? STAGE_LABEL[furthest] : 'No applications' },
      ],
      [
        ...(a.id === ctx.users.applicant.id ? [] : [{ label: 'Applicant record', href: `/admin/applicants/${a.id}`, meta: a.category_name ?? 'No career field' }]),
        ...apps.map((x) => ({ label: x.job_title, href: `/admin/jobs/${x.job_id}`, meta: `${x.employer_name} · ${STAGE_LABEL[x.stage]}` })),
      ],
    ));
  }

  for (const e of employers) {
    const source = sourceFor(e.contact_user_id);
    const firstSeen = new Date(time(e.created_at) - (0.2 + hash(`efs-${e.id}`) * 6) * DAY).toISOString();
    const eJobs = jobs.filter((j) => j.employer_id === e.id).sort((a, b) => time(a.created_at) - time(b.created_at));
    const ePays = payments.filter((p) => p.employer_id === e.id).sort((a, b) => time(a.created_at) - time(b.created_at));
    const eApps = applications.filter((x) => eJobs.some((j) => j.id === x.job_id)).sort((a, b) => time(a.applied_at) - time(b.applied_at));
    const hires = eApps.filter((x) => x.stage === 'hired');
    const liveTimes = eJobs.map((j) => j.published_at).filter((t): t is string => !!t).sort();
    const hireTimes = hires.map((h) => h.history[h.history.length - 1].at).sort();
    const events: JourneyEvent[] = [
      { at: firstSeen, title: `Arrived from ${source}`, detail: 'Landed on the “Advertise jobs” page', kind: 'acquisition' },
      { at: e.created_at, title: `Created employer portal for ${e.name}`, detail: `${e.industry} · ${e.size} · ${e.location}`, kind: 'account' },
    ];
    for (const j of eJobs) {
      events.push({ at: j.created_at, title: `Posted: ${j.title}`, detail: `${j.sector_name} · ${j.location} · ${j.work_type}`, kind: 'job' });
      if (j.published_at) events.push({ at: j.published_at, title: `Approved and live: ${j.title}`, detail: 'Reviewed by Avenyra staff', kind: 'moderation' });
      if (j.status === 'rejected') events.push({ at: new Date(time(j.created_at) + 0.5 * DAY).toISOString(), title: `Rejected: ${j.title}`, detail: j.rejection_reason ?? '', kind: 'moderation' });
    }
    for (const p of ePays) events.push({ at: p.created_at, title: `Paid ${kes(p.amount)} by ${p.method}`, detail: `${PLANS.find((x) => x.id === p.plan)!.name} plan · ref ${p.reference}`, kind: 'payment' });
    if (eApps[0]) events.push({ at: eApps[0].applied_at, title: `First applicant: ${eApps[0].applicant_name}`, detail: `For ${eApps[0].job_title}`, kind: 'application' });
    for (const h of hires) events.push({ at: h.history[h.history.length - 1].at, title: `Hired ${h.applicant_name}`, detail: `As ${h.job_title}`, kind: 'outcome' });
    out.push(build(
      { id: e.contact_user_id, name: `${e.contact_name} (${e.name})`, email: e.contact_email, role: 'employer' },
      EMPLOYER_STAGES,
      [firstSeen, e.created_at, eJobs[0]?.created_at ?? null, ePays[0]?.created_at ?? null, liveTimes[0] ?? null, eApps[0]?.applied_at ?? null, hireTimes[0] ?? null],
      events,
      [
        { label: 'Source', value: source },
        { label: 'Jobs posted', value: String(eJobs.length) },
        { label: 'Total spend', value: kes(ePays.reduce((s, p) => s + p.amount, 0)) },
        { label: 'Applicants received', value: String(eApps.length) },
        { label: 'Hires', value: String(hires.length) },
      ],
      eJobs.map((j) => ({ label: j.title, href: `/admin/jobs/${j.id}`, meta: `${j.status.replace('_', ' ')} · ${j.applications} applicants` })),
    ));
  }

  return out.sort((a, b) => time(b.last_activity) - time(a.last_activity));
}
