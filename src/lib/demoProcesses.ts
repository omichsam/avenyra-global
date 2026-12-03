// Demo mode: hiring processes after shortlisting (interviews, offers,
// onboarding after hire), saved jobs and alerts, notifications, the staff
// activity log, and each role's personalised dashboard data.
// lib/demoJobs.ts passes in its data store; this module never imports it.

import type { User, UserRole, ApplicantListItem } from './types';
import {
  STAGE_LABEL,
  type AdminHome,
  type AppNotification,
  type ApplicantHome,
  type ApplicationStage,
  type Employer,
  type EmployerHome,
  type Interview,
  type InterviewMode,
  type Job,
  type JobAlert,
  type JobApplicationRecord,
  type Offer,
  type OnboardingItem,
  type OnboardingOwner,
  type Payment,
  type Placement,
  type SuperadminOverview,
  type Task,
} from './jobsTypes';

export const PROCESS_NOT_HANDLED = Symbol('process-not-handled');

export interface ProcessStore {
  readonly jobs: Job[];
  readonly applications: JobApplicationRecord[];
  readonly employers: (Employer & { contact_name: string; contact_email: string })[];
  readonly payments: Payment[];
}

export interface ProcessCtx {
  role: UserRole | 'visitor';
  me: User;
  users: Record<UserRole, User>;
  applicants: ApplicantListItem[];
  now: number;
  newId: (prefix: string) => string;
  fail: (status: number, message: string) => never;
}

interface Req {
  method: string;
  path: string;
  seg: string[];
  params: URLSearchParams;
  data: Record<string, unknown>;
}

const DAY = 86_400_000;
const STAFF_IDS = ['u-admin', 'u-super'];
const time = (iso: string) => new Date(iso).getTime();
const iso = (ms: number) => new Date(ms).toISOString();

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const ONBOARDING_TEMPLATE: { key: string; label: string; owner: OnboardingOwner; needs?: string[] }[] = [
  { key: 'id', label: 'Upload national ID or passport', owner: 'applicant' },
  { key: 'kra', label: 'Provide KRA PIN certificate', owner: 'applicant' },
  { key: 'nssf', label: 'Provide NSSF number', owner: 'applicant' },
  { key: 'sha', label: 'Provide SHA (SHIF) number', owner: 'applicant' },
  { key: 'bank', label: 'Add bank details for payroll', owner: 'applicant' },
  { key: 'verify', label: 'Verify identity and statutory documents', owner: 'avenyra', needs: ['id', 'kra', 'nssf', 'sha', 'bank'] },
  { key: 'contract', label: 'Issue employment contract', owner: 'avenyra', needs: ['verify'] },
  { key: 'sign', label: 'Sign the employment contract', owner: 'applicant', needs: ['contract'] },
  { key: 'payroll', label: 'Add to payroll', owner: 'avenyra', needs: ['sign'] },
  { key: 'start', label: 'Confirm start date and induction plan', owner: 'employer' },
  { key: 'equipment', label: 'Prepare workstation, email and equipment', owner: 'employer' },
];

// ---------- State ----------

let seeded = false;
let interviews: Interview[] = [];
let offers: Offer[] = [];
let placements: Placement[] = [];
const saved: Record<string, string[]> = {};
const alerts: Record<string, JobAlert[]> = {};
const notifications: Record<string, AppNotification[]> = {};
let activity: { at: string; who: string; what: string; href: string }[] = [];
let nextNote = 1;

export function notify(userIds: string | string[], title: string, body: string, href: string, at = new Date().toISOString(), read = false) {
  for (const uid of Array.isArray(userIds) ? userIds : [userIds]) {
    (notifications[uid] ??= []).push({ id: `n-${nextNote++}`, title, body, href, at, read });
  }
}
export const notifyStaff = (title: string, body: string, href: string, at?: string, read = false) => notify(STAFF_IDS, title, body, href, at, read);
export function logActivity(who: string, what: string, href: string, at = new Date().toISOString()) {
  activity.push({ at, who, what, href });
}

const employerOf = (store: ProcessStore, jobId: string) => {
  const job = store.jobs.find((j) => j.id === jobId)!;
  return store.employers.find((e) => e.id === job.employer_id)!;
};
const midSalary = (j: Job) => (j.salary_min && j.salary_max ? Math.round((j.salary_min + j.salary_max) / 2 / 1000) * 1000 : j.salary_min ?? j.salary_max ?? 80000);

function newPlacement(store: ProcessStore, app: JobApplicationRecord, offer: Offer, createdAt: number, ctxNow: number, newId: (p: string) => string, progress = 0): Placement {
  const items: OnboardingItem[] = ONBOARDING_TEMPLATE.map((t, i) => {
    const done = i < progress;
    return { key: t.key, label: t.label, owner: t.owner, done_at: done ? iso(Math.min(ctxNow - 0.01 * DAY, createdAt + (i + 1) * 0.4 * DAY)) : null, done_by: done ? (t.owner === 'avenyra' ? 'Peter Otieno' : t.owner === 'employer' ? employerOf(store, app.job_id).contact_name : app.applicant_name) : null };
  });
  return {
    id: newId('pl'), application_id: app.id, job_id: app.job_id, job_title: app.job_title, employer_name: app.employer_name,
    applicant_id: app.applicant_id, applicant_name: app.applicant_name, start_date: offer.start_date, salary: offer.salary, items, created_at: iso(createdAt),
  };
}

// Builds interviews, offers, onboarding, saved jobs, alerts, notifications and
// the activity log from the seeded application histories.
export function seedProcesses(ctx: ProcessCtx, store: ProcessStore) {
  if (seeded) return;
  seeded = true;
  const { now, newId } = ctx;
  const grace = ctx.users.applicant;

  // The demo applicant: one application at interview stage with an unconfirmed
  // interview, so her dashboard has something to act on.
  const graceApps = store.applications.filter((a) => a.applicant_id === grace.id).sort((a, b) => time(a.applied_at) - time(b.applied_at));
  if (graceApps[0]) {
    const app = graceApps[0];
    const e = employerOf(store, app.job_id);
    const base = time(app.applied_at);
    app.history = [
      app.history[0],
      { stage: 'screening', at: iso(Math.min(now - 2 * DAY, base + 0.8 * DAY)), by: 'Peter Otieno' },
      { stage: 'shortlisted', at: iso(Math.min(now - 1.5 * DAY, base + 1.6 * DAY)), by: e.contact_name },
      { stage: 'interview', at: iso(now - 0.4 * DAY), by: e.contact_name },
    ];
    app.stage = 'interview';
  }

  for (const app of store.applications) {
    const e = employerOf(store, app.job_id);
    const job = store.jobs.find((j) => j.id === app.job_id)!;
    const interviewEvent = app.history.find((h) => h.stage === 'interview');
    if (interviewEvent) {
      const scheduledAt = time(interviewEvent.at);
      let at = scheduledAt + (1 + hash(`iv-${app.id}`) * 2) * DAY;
      let status: Interview['status'] = at < now ? 'completed' : hash(`ivc-${app.id}`) < 0.5 ? 'confirmed' : 'scheduled';
      if (app.stage === 'interview' && at < now) { at = now + (0.6 + hash(`ivf-${app.id}`) * 4) * DAY; status = 'confirmed'; }
      if (app.applicant_id === grace.id) { at = now + 2 * DAY; status = 'scheduled'; }
      const d = new Date(at); d.setMinutes(0, 0, 0); d.setHours(9 + Math.floor(hash(`ivh-${app.id}`) * 7));
      const mode: InterviewMode = (['Video call', 'In person', 'Phone'] as InterviewMode[])[Math.floor(hash(`ivm-${app.id}`) * 3)];
      interviews.push({
        id: newId('iv'), application_id: app.id, job_id: app.job_id, job_title: app.job_title, employer_name: app.employer_name,
        applicant_id: app.applicant_id, applicant_name: app.applicant_name, at: d.toISOString(), mode,
        location: mode === 'Video call' ? 'Google Meet link sent by email' : mode === 'Phone' ? 'We’ll call your registered number' : `${e.name}, ${e.location}`,
        status, scheduled_by: interviewEvent.by,
      });
    }
    const offerEvent = app.history.find((h) => h.stage === 'offer');
    if (offerEvent) {
      const hired = app.history.find((h) => h.stage === 'hired');
      const offer: Offer = {
        id: newId('of'), application_id: app.id, job_id: app.job_id, job_title: app.job_title, employer_name: app.employer_name,
        applicant_id: app.applicant_id, applicant_name: app.applicant_name, salary: midSalary(job),
        start_date: iso(time(offerEvent.at) + 21 * DAY).slice(0, 10), status: hired ? 'accepted' : 'sent', sent_at: offerEvent.at, responded_at: hired?.at ?? null,
      };
      offers.push(offer);
      if (hired) placements.push(newPlacement(store, app, offer, time(hired.at), now, newId, Math.floor(hash(`pl-${app.id}`) * 9) + 1));
    }
  }

  // Saved jobs and an alert for the demo applicant.
  const live = store.jobs.filter((j) => j.status === 'live');
  const graceJobIds = new Set(graceApps.map((a) => a.job_id));
  saved[grace.id] = live.filter((j) => !graceJobIds.has(j.id)).slice(0, 2).map((j) => j.id);
  alerts[grace.id] = [{ id: newId('al'), sector_id: 'c-fin', sector_name: 'Finance & Accounting', location: 'Nairobi', created_at: iso(now - 5 * DAY), matches: 0 }];

  // Notifications and activity, newest events from the last fortnight.
  const recent = (at: string) => now - time(at) < 14 * DAY;
  for (const app of store.applications) {
    const e = employerOf(store, app.job_id);
    for (const h of app.history) {
      if (h.stage === 'applied') {
        if (recent(h.at)) notify(e.contact_user_id, `New applicant: ${app.applicant_name}`, `Applied for ${app.job_title}`, `/employer/jobs/${app.job_id}`, h.at, now - time(h.at) > 2 * DAY);
        continue;
      }
      logActivity(h.by, `moved ${app.applicant_name} to ${STAGE_LABEL[h.stage]} for ${app.job_title}`, `/admin/jobs/${app.job_id}`, h.at);
      if (recent(h.at)) notify(app.applicant_id, `${STAGE_LABEL[h.stage]}: ${app.job_title}`, h.stage === 'rejected' ? `${app.employer_name} has chosen other candidates.` : `${app.employer_name} moved your application forward.`, `/jobs/${app.job_id}`, h.at, now - time(h.at) > 3 * DAY);
    }
  }
  for (const j of store.jobs) {
    const e = store.employers.find((x) => x.id === j.employer_id)!;
    if (j.published_at) {
      logActivity('Peter Otieno', `approved ${j.title} for ${e.name}`, `/admin/jobs/${j.id}`, j.published_at);
      if (recent(j.published_at)) notify(e.contact_user_id, `Approved and live: ${j.title}`, 'Your job is now on the jobs board.', `/employer/jobs/${j.id}`, j.published_at, true);
    }
    if (j.status === 'pending_review') notifyStaff(`Job awaiting approval: ${j.title}`, `Paid by ${e.name}`, `/admin/jobs/${j.id}`, j.created_at);
    if (j.status === 'rejected') notify(e.contact_user_id, `Not approved: ${j.title}`, j.rejection_reason ?? '', `/employer/jobs/${j.id}`, j.created_at);
  }
  for (const p of store.payments) {
    logActivity(p.employer_name, `paid KES ${p.amount.toLocaleString()} by ${p.method}`, '/superadmin/revenue', p.created_at);
    const e = store.employers.find((x) => x.id === p.employer_id)!;
    if (recent(p.created_at)) notify(e.contact_user_id, `Payment received: KES ${p.amount.toLocaleString()}`, `Reference ${p.reference}`, '/employer/billing', p.created_at, true);
  }
  for (const iv of interviews.filter((i) => i.status !== 'completed')) {
    notify(iv.applicant_id, `Interview: ${iv.job_title}`, `${new Date(iv.at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · ${iv.mode}`, '/dashboard', iso(now - 0.4 * DAY), iv.status === 'confirmed');
  }
  for (const pl of placements) {
    const docsDone = pl.items.filter((i) => i.owner === 'applicant' && ['id', 'kra', 'nssf', 'sha', 'bank'].includes(i.key)).every((i) => i.done_at);
    const verified = pl.items.find((i) => i.key === 'verify')!.done_at;
    if (docsDone && !verified) notifyStaff(`Documents ready to verify: ${pl.applicant_name}`, `${pl.job_title} at ${pl.employer_name}`, '/admin/placements', pl.created_at);
  }
}

// ---------- Personalised dashboards ----------

const task = (id: string, title: string, detail: string, href: string, cta: string, tone: Task['tone'] = 'normal'): Task => ({ id, title, detail, href, cta, tone });
const when = (at: string) => new Date(at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function applicantHome(ctx: ProcessCtx, store: ProcessStore): ApplicantHome {
  const me = ctx.me;
  const profile = ctx.applicants.find((a) => a.id === me.id);
  const apps = store.applications.filter((a) => a.applicant_id === me.id).sort((a, b) => time(b.history[b.history.length - 1].at) - time(a.history[a.history.length - 1].at));
  const myInterviews = interviews.filter((i) => i.applicant_id === me.id && i.status !== 'cancelled').sort((a, b) => time(a.at) - time(b.at));
  const myOffers = offers.filter((o) => o.applicant_id === me.id).sort((a, b) => time(b.sent_at) - time(a.sent_at));
  const placement = placements.find((p) => p.applicant_id === me.id) ?? null;
  const live = store.jobs.filter((j) => j.status === 'live');
  const applied = new Set(apps.map((a) => a.job_id));
  const myAlerts = (alerts[me.id] ?? []).map((al) => ({ ...al, matches: live.filter((j) => (!al.sector_id || j.sector_id === al.sector_id) && (!al.location || j.location.toLowerCase().includes(al.location.toLowerCase())) && !applied.has(j.id)).length }));

  const tasks: Task[] = [];
  for (const o of myOffers.filter((x) => x.status === 'sent')) tasks.push(task(`offer-${o.id}`, `Respond to your offer from ${o.employer_name}`, `${o.job_title} · KES ${o.salary.toLocaleString()} a month · start ${new Date(o.start_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`, '#offers', 'Review offer', 'urgent'));
  for (const i of myInterviews.filter((x) => x.status === 'scheduled' && time(x.at) > ctx.now)) tasks.push(task(`iv-${i.id}`, `Confirm your interview for ${i.job_title}`, `${when(i.at)} · ${i.mode}`, '#interviews', 'Confirm', 'urgent'));
  if (placement) {
    const mine = placement.items.filter((i) => i.owner === 'applicant' && !i.done_at);
    if (mine.length) tasks.push(task('onboarding', `Finish onboarding for ${placement.job_title}`, `${mine.length} ${mine.length === 1 ? 'step' : 'steps'} left for you: ${mine[0].label.toLowerCase()}${mine.length > 1 ? ' and more' : ''}`, '/onboarding', 'Continue', 'urgent'));
  }
  if (!profile?.submitted_at) tasks.push(task('profile', 'Complete your Avenyra profile', 'Employers see your CV and screening answers with every application.', '/apply', 'Complete profile'));
  for (const al of myAlerts.filter((a) => a.matches > 0)) tasks.push(task(`al-${al.id}`, `${al.matches} new ${al.matches === 1 ? 'job matches' : 'jobs match'} your alert`, `${al.sector_name ?? 'Any sector'}${al.location ? ` in ${al.location}` : ''}`, `/jobs?${al.sector_id ? `sector=${al.sector_id}` : ''}${al.location ? `&location=${encodeURIComponent(al.location)}` : ''}`, 'See jobs'));
  if (!apps.length) tasks.push(task('browse', 'Apply to your first job', 'Your profile is sent to the employer with one click.', '/jobs', 'Browse jobs'));

  const strength = (profile?.category_id ? 25 : 0) + (profile?.location ? 15 : 0) + (profile?.submitted_at ? 35 : 0) + (apps.length ? 15 : 0) + ((alerts[me.id] ?? []).length ? 10 : 0);
  return {
    tasks,
    profile_strength: Math.min(100, strength),
    interviews: myInterviews,
    offers: myOffers,
    placement,
    applications: apps,
    saved: (saved[me.id] ?? []).map((id) => store.jobs.find((j) => j.id === id)).filter((j): j is Job => !!j),
    alerts: myAlerts,
    recommended: live.filter((j) => !applied.has(j.id) && !(saved[me.id] ?? []).includes(j.id)).sort((a, b) => Number(b.sector_id === profile?.category_id) - Number(a.sector_id === profile?.category_id)).slice(0, 3),
    stats: {
      applied: apps.length,
      in_progress: apps.filter((a) => a.stage !== 'hired' && a.stage !== 'rejected').length,
      interviews: myInterviews.filter((i) => time(i.at) > ctx.now).length,
      offers: myOffers.filter((o) => o.status === 'sent').length,
    },
  };
}

function employerHome(ctx: ProcessCtx, store: ProcessStore): EmployerHome {
  const e = store.employers.find((x) => x.contact_user_id === ctx.me.id);
  if (!e) ctx.fail(404, 'No employer profile found.');
  const jobIds = store.jobs.filter((j) => j.employer_id === e!.id).map((j) => j.id);
  const apps = store.applications.filter((a) => jobIds.includes(a.job_id));
  const ivs = interviews.filter((i) => jobIds.includes(i.job_id) && i.status !== 'cancelled');
  const ofs = offers.filter((o) => jobIds.includes(o.job_id));
  const pls = placements.filter((p) => jobIds.includes(p.job_id));
  const unpaid = store.jobs.filter((j) => jobIds.includes(j.id) && j.status === 'pending_payment');
  const rejected = store.jobs.filter((j) => jobIds.includes(j.id) && j.status === 'rejected');
  const shortlisted = apps.filter((a) => a.stage === 'shortlisted');
  const needOffer = apps.filter((a) => a.stage === 'interview' && ivs.some((i) => i.application_id === a.id && time(i.at) < ctx.now));

  const tasks: Task[] = [];
  if (unpaid.length) tasks.push(task('pay', `Pay for ${unpaid.length} ${unpaid.length === 1 ? 'job' : 'jobs'} to publish ${unpaid.length === 1 ? 'it' : 'them'}`, unpaid.map((j) => j.title).join(', '), '/employer/checkout', 'Go to checkout', 'urgent'));
  for (const j of rejected) tasks.push(task(`fix-${j.id}`, `Fix and resubmit “${j.title}”`, j.rejection_reason ?? 'Not approved', `/employer/jobs/${j.id}/edit`, 'Edit job', 'urgent'));
  if (shortlisted.length) tasks.push(task('interview', `Schedule interviews with ${shortlisted.length} shortlisted ${shortlisted.length === 1 ? 'candidate' : 'candidates'}`, shortlisted.slice(0, 3).map((a) => a.applicant_name).join(', '), `/employer/jobs/${shortlisted[0].job_id}`, 'Schedule'));
  for (const a of needOffer) tasks.push(task(`offer-${a.id}`, `Decide on ${a.applicant_name} after their interview`, `${a.job_title}: send an offer or let them know`, `/employer/jobs/${a.job_id}`, 'Decide'));
  const pendingOffers = ofs.filter((o) => o.status === 'sent');
  if (pendingOffers.length) tasks.push(task('offers', `${pendingOffers.length} ${pendingOffers.length === 1 ? 'offer is' : 'offers are'} awaiting the candidate’s reply`, pendingOffers.map((o) => o.applicant_name).join(', '), '#offers', 'View offers'));
  for (const p of pls) {
    const mine = p.items.filter((i) => i.owner === 'employer' && !i.done_at);
    if (mine.length) tasks.push(task(`onb-${p.id}`, `Prepare for ${p.applicant_name}’s first day`, `${mine.map((i) => i.label.toLowerCase()).join('; ')} · starts ${new Date(p.start_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`, '#hires', 'Open checklist'));
  }
  return {
    tasks,
    interviews: ivs.filter((i) => time(i.at) > ctx.now - DAY).sort((a, b) => time(a.at) - time(b.at)),
    offers: ofs.sort((a, b) => time(b.sent_at) - time(a.sent_at)),
    placements: pls,
    shortlisted,
  };
}

function adminHome(ctx: ProcessCtx, store: ProcessStore): AdminHome {
  const pending = store.jobs.filter((j) => j.status === 'pending_review');
  const toVerify = placements.filter((p) => p.items.filter((i) => ['id', 'kra', 'nssf', 'sha', 'bank'].includes(i.key)).every((i) => i.done_at) && !p.items.find((i) => i.key === 'verify')!.done_at);
  const contracts = placements.filter((p) => p.items.find((i) => i.key === 'verify')!.done_at && !p.items.find((i) => i.key === 'contract')!.done_at);
  const payroll = placements.filter((p) => p.items.find((i) => i.key === 'sign')!.done_at && !p.items.find((i) => i.key === 'payroll')!.done_at);
  const stalled = ctx.applicants.filter((a) => !a.submitted_at && a.is_active && ctx.now - time(a.created_at) > 7 * DAY);
  const staleOffers = offers.filter((o) => o.status === 'sent' && ctx.now - time(o.sent_at) > 3 * DAY);
  const today = interviews.filter((i) => i.status !== 'cancelled' && time(i.at) > ctx.now - 2 * 3600_000 && time(i.at) < ctx.now + 2 * DAY).sort((a, b) => time(a.at) - time(b.at));

  const tasks: Task[] = [];
  if (pending.length) tasks.push(task('approve', `Approve ${pending.length} paid job ${pending.length === 1 ? 'ad' : 'ads'}`, pending.map((j) => `${j.title} (${j.employer_name})`).join(', '), '/admin/jobs', 'Review', 'urgent'));
  if (toVerify.length) tasks.push(task('verify', `Verify documents for ${toVerify.length} new ${toVerify.length === 1 ? 'hire' : 'hires'}`, toVerify.map((p) => p.applicant_name).join(', '), '/admin/placements', 'Verify', 'urgent'));
  if (contracts.length) tasks.push(task('contracts', `Issue ${contracts.length} employment ${contracts.length === 1 ? 'contract' : 'contracts'}`, contracts.map((p) => p.applicant_name).join(', '), '/admin/placements', 'Issue'));
  if (payroll.length) tasks.push(task('payroll', `Add ${payroll.length} signed ${payroll.length === 1 ? 'hire' : 'hires'} to payroll`, payroll.map((p) => p.applicant_name).join(', '), '/admin/placements', 'Open'));
  if (staleOffers.length) tasks.push(task('offers', `Chase ${staleOffers.length} ${staleOffers.length === 1 ? 'offer' : 'offers'} with no reply after 3 days`, staleOffers.map((o) => `${o.applicant_name} (${o.employer_name})`).join(', '), '/admin/journeys', 'Follow up'));
  if (stalled.length) tasks.push(task('stalled', `Nudge ${stalled.length} applicants who haven’t finished their profile`, 'In progress for more than 7 days', '/admin/applicants', 'View'));

  const weekAgo = ctx.now - 7 * DAY;
  const mine = activity.filter((a) => a.who === ctx.me.full_name && time(a.at) > weekAgo);
  return {
    tasks,
    interviews_today: today,
    placements: [...placements].sort((a, b) => time(b.created_at) - time(a.created_at)),
    my_week: [
      { label: 'Jobs approved', value: mine.filter((a) => a.what.startsWith('approved')).length },
      { label: 'Candidates moved', value: mine.filter((a) => a.what.startsWith('moved')).length },
      { label: 'Onboarding steps', value: mine.filter((a) => a.what.startsWith('completed')).length },
    ],
    team_activity: [...activity].sort((a, b) => time(b.at) - time(a.at)).slice(0, 12),
  };
}

function superOverview(ctx: ProcessCtx, store: ProcessStore): SuperadminOverview {
  const d = new Date(ctx.now);
  const monthStart = (offset: number) => new Date(d.getFullYear(), d.getMonth() - offset, 1).getTime();
  const inMonth = (at: string, offset: number) => time(at) >= monthStart(offset) && time(at) < monthStart(offset - 1);
  const paid = store.payments.filter((p) => p.status === 'paid');
  const thisRev = paid.filter((p) => inMonth(p.created_at, 0)).reduce((s, p) => s + p.amount, 0);
  const lastRev = paid.filter((p) => inMonth(p.created_at, 1)).reduce((s, p) => s + p.amount, 0);
  const hires = store.applications.filter((a) => a.stage === 'hired');
  const daysToHire = hires.map((a) => (time(a.history[a.history.length - 1].at) - time(a.applied_at)) / DAY).sort((a, b) => a - b);
  const medianHire = daysToHire.length ? daysToHire[Math.floor(daysToHire.length / 2)] : null;
  const newApplicants = ctx.applicants.filter((a) => inMonth(a.created_at, 0)).length;
  const lastApplicants = ctx.applicants.filter((a) => inMonth(a.created_at, 1)).length;
  const months = [5, 4, 3, 2, 1, 0];
  const label = (offset: number) => new Date(monthStart(offset)).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);
  const views = store.jobs.reduce((s, j) => s + j.views, 0);
  const reachedStage = (s: ApplicationStage) => store.applications.filter((a) => a.history.some((h) => h.stage === s)).length;
  const spend = new Map<string, number>();
  for (const p of paid) spend.set(p.employer_name, (spend.get(p.employer_name) ?? 0) + p.amount);

  const pending = store.jobs.filter((j) => j.status === 'pending_review').length;
  const toVerify = placements.filter((p) => !p.items.find((i) => i.key === 'verify')!.done_at).length;
  const suspended = store.employers.filter((e) => !e.is_active).length;
  const decisions: Task[] = [];
  if (pending) decisions.push(task('approve', `${pending} job ${pending === 1 ? 'ad awaits' : 'ads await'} approval`, 'Paid listings held until reviewed', '/admin/jobs', 'Review', 'urgent'));
  if (toVerify) decisions.push(task('verify', `${toVerify} new ${toVerify === 1 ? 'hire is' : 'hires are'} still being onboarded`, 'Documents, contracts and payroll', '/admin/placements', 'Open'));
  if (suspended) decisions.push(task('suspended', `${suspended} employer ${suspended === 1 ? 'account is' : 'accounts are'} suspended`, 'Review whether to reactivate', '/superadmin/employers', 'Review'));
  decisions.push(task('pricing', 'Review listing prices', `Standard KES 7,500 · Featured KES 15,000 · ${Math.round((paid.filter((p) => p.plan === 'featured').length / Math.max(1, paid.length)) * 100)}% of payments are featured`, '/superadmin/revenue', 'See revenue'));

  return {
    kpis: [
      { label: 'Revenue this month', value: `KES ${thisRev.toLocaleString()}`, hint: 'Job listings', delta: pct(thisRev, lastRev), deltaText: pct(thisRev, lastRev) === null ? null : 'vs last month' },
      { label: 'New applicants', value: String(newApplicants), hint: 'This month', delta: newApplicants - lastApplicants, deltaText: 'vs last month' },
      { label: 'Active employers', value: String(store.employers.filter((e) => e.is_active).length), hint: `${store.jobs.filter((j) => j.status === 'live').length} live jobs`, delta: null, deltaText: null },
      { label: 'Hires', value: String(hires.length), hint: 'Through the jobs board', delta: null, deltaText: null },
      { label: 'Median time to hire', value: medianHire === null ? 'No data' : `${medianHire.toFixed(1)} days`, hint: 'Application to hire', delta: null, deltaText: null },
    ],
    funnel: [
      { label: 'Job views', value: views },
      { label: 'Applications', value: store.applications.length },
      { label: 'Shortlisted', value: reachedStage('shortlisted') },
      { label: 'Interviewed', value: reachedStage('interview') },
      { label: 'Offers made', value: offers.length },
      { label: 'Hired', value: hires.length },
    ],
    users_by_role: [
      { label: 'Applicants', value: ctx.applicants.length },
      { label: 'Employers', value: store.employers.length },
      { label: 'Admins', value: 3 },
      { label: 'Superadmins', value: 1 },
    ],
    monthly_revenue: months.map((o) => ({ month: label(o), amount: paid.filter((p) => inMonth(p.created_at, o)).reduce((s, p) => s + p.amount, 0) })),
    monthly_signups: months.map((o) => ({ month: label(o), applicants: ctx.applicants.filter((a) => inMonth(a.created_at, o)).length, employers: store.employers.filter((e) => inMonth(e.created_at, o)).length })),
    decisions,
    team_activity: [...activity].sort((a, b) => time(b.at) - time(a.at)).slice(0, 10),
    top_employers: [...spend].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5),
  };
}

// ---------- Request handling ----------

export function handleProcesses(req: Req, ctx: ProcessCtx, store: ProcessStore): unknown {
  const { method, path, seg, data } = req;
  const { role, me } = ctx;
  const isStaff = role === 'admin' || role === 'superadmin';
  const ownsJob = (jobId: string) => role === 'employer' && employerOf(store, jobId).contact_user_id === me.id;

  if (path === '/notifications') {
    if (role === 'visitor') return [];
    return [...(notifications[me.id] ?? [])].sort((a, b) => time(b.at) - time(a.at)).slice(0, 40);
  }
  if (path === '/notifications/read-all' && method === 'POST') {
    for (const n of notifications[me.id] ?? []) n.read = true;
    return { ok: true };
  }

  if (path === '/me/home') {
    if (role !== 'applicant') ctx.fail(403, 'Not allowed.');
    return applicantHome(ctx, store);
  }
  if (path === '/employer/home') {
    if (role !== 'employer') ctx.fail(403, 'Not allowed.');
    return employerHome(ctx, store);
  }
  if (path === '/admin/home') {
    if (!isStaff) ctx.fail(403, 'Not allowed.');
    return adminHome(ctx, store);
  }
  if (path === '/superadmin/overview') {
    if (role !== 'superadmin') ctx.fail(403, 'Not allowed.');
    return superOverview(ctx, store);
  }
  if (path === '/admin/placements') {
    if (!isStaff) ctx.fail(403, 'Not allowed.');
    return [...placements].sort((a, b) => time(b.created_at) - time(a.created_at));
  }
  if (path === '/onboarding/me') {
    if (role !== 'applicant') ctx.fail(403, 'Not allowed.');
    return placements.find((p) => p.applicant_id === me.id) ?? null;
  }

  // Saved jobs and alerts (applicant)
  if (seg[0] === 'saved-jobs') {
    if (role !== 'applicant') ctx.fail(403, 'Sign in as an applicant to save jobs.');
    const list = (saved[me.id] ??= []);
    if (method === 'POST' && seg[1] && !list.includes(seg[1])) list.push(seg[1]);
    if (method === 'DELETE' && seg[1]) saved[me.id] = list.filter((id) => id !== seg[1]);
    return saved[me.id];
  }
  if (seg[0] === 'job-alerts') {
    if (role !== 'applicant') ctx.fail(403, 'Not allowed.');
    const list = (alerts[me.id] ??= []);
    if (method === 'POST') {
      const sector = data.sector_id ? String(data.sector_id) : null;
      list.push({ id: ctx.newId('al'), sector_id: sector, sector_name: data.sector_name ? String(data.sector_name) : null, location: data.location ? String(data.location) : null, created_at: new Date().toISOString(), matches: 0 });
    }
    if (method === 'DELETE' && seg[1]) alerts[me.id] = list.filter((a) => a.id !== seg[1]);
    return alerts[me.id];
  }

  // Process for one job (owner or staff): its interviews, offers, placements.
  if (seg[0] === 'jobs' && seg[1] && seg[2] === 'process') {
    if (!isStaff && !ownsJob(seg[1])) ctx.fail(403, 'Not allowed.');
    return {
      interviews: interviews.filter((i) => i.job_id === seg[1] && i.status !== 'cancelled'),
      offers: offers.filter((o) => o.job_id === seg[1]),
      placements: placements.filter((p) => p.job_id === seg[1]),
    };
  }

  // Schedule an interview / send an offer (job owner or staff)
  if (seg[0] === 'job-applications' && seg[1] && (seg[2] === 'interview' || seg[2] === 'offer') && method === 'POST') {
    const app = store.applications.find((a) => a.id === seg[1]);
    if (!app) ctx.fail(404, 'Application not found.');
    if (!isStaff && !ownsJob(app!.job_id)) ctx.fail(403, 'Not allowed.');
    const now = new Date().toISOString();
    if (seg[2] === 'interview') {
      const at = String(data.at ?? '');
      if (!at || Number.isNaN(time(at)) || time(at) < Date.now()) ctx.fail(400, 'Choose a date and time in the future.');
      for (const i of interviews) if (i.application_id === app!.id && i.status !== 'completed') i.status = 'cancelled';
      const iv: Interview = {
        id: ctx.newId('iv'), application_id: app!.id, job_id: app!.job_id, job_title: app!.job_title, employer_name: app!.employer_name,
        applicant_id: app!.applicant_id, applicant_name: app!.applicant_name, at: new Date(at).toISOString(), mode: (data.mode as InterviewMode) || 'Video call',
        location: String(data.location || 'Details sent by email'), status: 'scheduled', scheduled_by: me.full_name,
      };
      interviews.push(iv);
      if (app!.stage !== 'interview') { app!.stage = 'interview'; app!.history = [...app!.history, { stage: 'interview', at: now, by: me.full_name }]; }
      notify(app!.applicant_id, `Interview invitation: ${app!.job_title}`, `${when(iv.at)} · ${iv.mode}. Please confirm.`, '/dashboard');
      logActivity(me.full_name, `scheduled an interview with ${app!.applicant_name} for ${app!.job_title}`, `/admin/jobs/${app!.job_id}`);
      return iv;
    }
    const salary = Number(data.salary);
    const start = String(data.start_date ?? '');
    if (!salary || salary < 1000) ctx.fail(400, 'Enter the monthly salary in KES.');
    if (!start || time(start) < Date.now() - DAY) ctx.fail(400, 'Choose a start date in the future.');
    const offer: Offer = {
      id: ctx.newId('of'), application_id: app!.id, job_id: app!.job_id, job_title: app!.job_title, employer_name: app!.employer_name,
      applicant_id: app!.applicant_id, applicant_name: app!.applicant_name, salary, start_date: start, status: 'sent', sent_at: now, responded_at: null,
    };
    offers.push(offer);
    for (const i of interviews) if (i.application_id === app!.id && i.status !== 'cancelled') i.status = 'completed';
    app!.stage = 'offer';
    app!.history = [...app!.history, { stage: 'offer', at: now, by: me.full_name }];
    notify(app!.applicant_id, `Job offer: ${app!.job_title}`, `${app!.employer_name} has offered you the role at KES ${salary.toLocaleString()} a month.`, '/dashboard');
    logActivity(me.full_name, `sent an offer to ${app!.applicant_name} for ${app!.job_title}`, `/admin/jobs/${app!.job_id}`);
    return offer;
  }

  // Applicant responses
  if (seg[0] === 'interviews' && seg[1] && seg[2] === 'respond' && method === 'POST') {
    const iv = interviews.find((i) => i.id === seg[1]);
    if (!iv || iv.applicant_id !== me.id) ctx.fail(404, 'Interview not found.');
    const e = employerOf(store, iv!.job_id);
    if (data.action === 'confirm') {
      iv!.status = 'confirmed';
      notify(e.contact_user_id, `${iv!.applicant_name} confirmed their interview`, `${iv!.job_title} · ${when(iv!.at)}`, `/employer/jobs/${iv!.job_id}`);
    } else {
      iv!.status = 'reschedule_requested';
      notify([e.contact_user_id, ...STAFF_IDS], `${iv!.applicant_name} asked to reschedule`, `${iv!.job_title}: ${String(data.note || 'No reason given')}`, `/employer/jobs/${iv!.job_id}`);
    }
    logActivity(me.full_name, `${data.action === 'confirm' ? 'confirmed' : 'asked to reschedule'} an interview for ${iv!.job_title}`, `/admin/jobs/${iv!.job_id}`);
    return iv;
  }
  if (seg[0] === 'offers' && seg[1] && seg[2] === 'respond' && method === 'POST') {
    const offer = offers.find((o) => o.id === seg[1]);
    if (!offer || offer.applicant_id !== me.id) ctx.fail(404, 'Offer not found.');
    if (offer!.status !== 'sent') ctx.fail(400, 'You’ve already responded to this offer.');
    const app = store.applications.find((a) => a.id === offer!.application_id)!;
    const e = employerOf(store, offer!.job_id);
    const now = new Date().toISOString();
    offer!.responded_at = now;
    if (data.accept) {
      offer!.status = 'accepted';
      app.stage = 'hired';
      app.history = [...app.history, { stage: 'hired', at: now, by: me.full_name }];
      placements.push(newPlacement(store, app, offer!, Date.now(), Date.now(), ctx.newId, 0));
      notify([e.contact_user_id, ...STAFF_IDS], `${me.full_name} accepted your offer`, `${offer!.job_title} · onboarding has started`, role === 'applicant' ? `/employer/jobs/${offer!.job_id}` : '/admin/placements');
      notify(me.id, 'Welcome aboard! Start your onboarding', 'Upload your documents so Avenyra can prepare your contract.', '/onboarding');
    } else {
      offer!.status = 'declined';
      app.stage = 'rejected';
      app.history = [...app.history, { stage: 'rejected', at: now, by: me.full_name }];
      notify([e.contact_user_id, ...STAFF_IDS], `${me.full_name} declined the offer`, offer!.job_title, `/employer/jobs/${offer!.job_id}`);
    }
    logActivity(me.full_name, `${data.accept ? 'accepted' : 'declined'} the offer for ${offer!.job_title}`, `/admin/jobs/${offer!.job_id}`);
    return offer;
  }

  // Onboarding checklist items: each owner ticks their own steps.
  if (seg[0] === 'placements' && seg[1] && seg[2] === 'items' && seg[3] && method === 'PATCH') {
    const p = placements.find((x) => x.id === seg[1]);
    if (!p) ctx.fail(404, 'Placement not found.');
    const item = p!.items.find((i) => i.key === seg[3]);
    if (!item) ctx.fail(404, 'Step not found.');
    const allowed = (item!.owner === 'applicant' && p!.applicant_id === me.id) || (item!.owner === 'avenyra' && isStaff) || (item!.owner === 'employer' && ownsJob(p!.job_id));
    if (!allowed) ctx.fail(403, item!.owner === 'avenyra' ? 'Only Avenyra staff can complete this step.' : item!.owner === 'employer' ? 'Only the employer can complete this step.' : 'Only the new hire can complete this step.');
    const needs = ONBOARDING_TEMPLATE.find((t) => t.key === item!.key)?.needs ?? [];
    const missing = needs.filter((k) => !p!.items.find((i) => i.key === k)?.done_at);
    if (data.done && missing.length) ctx.fail(400, `Finish first: ${missing.map((k) => p!.items.find((i) => i.key === k)!.label.toLowerCase()).join('; ')}.`);
    item!.done_at = data.done ? new Date().toISOString() : null;
    item!.done_by = data.done ? me.full_name : null;
    if (data.done) {
      logActivity(me.full_name, `completed “${item!.label}” for ${p!.applicant_name}`, '/admin/placements');
      const e = employerOf(store, p!.job_id);
      const docsDone = p!.items.filter((i) => ['id', 'kra', 'nssf', 'sha', 'bank'].includes(i.key)).every((i) => i.done_at);
      if (item!.owner === 'applicant' && docsDone && ['id', 'kra', 'nssf', 'sha', 'bank'].includes(item!.key)) notifyStaff(`Documents ready to verify: ${p!.applicant_name}`, `${p!.job_title} at ${p!.employer_name}`, '/admin/placements');
      if (item!.key === 'contract') notify(p!.applicant_id, 'Your contract is ready to sign', `${p!.job_title} at ${p!.employer_name}`, '/onboarding');
      if (item!.key === 'payroll') notify([p!.applicant_id, e.contact_user_id], `${p!.applicant_name} is on payroll`, `Starts ${new Date(p!.start_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`, '/onboarding');
    }
    return p;
  }

  return PROCESS_NOT_HANDLED;
}
