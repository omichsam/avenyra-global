// Demo mode: explore the portals with sample data, without a backend or login.
//
// Loaded on demand only when demo mode is on (see lib/demoFlag.ts). While a
// demo session is active, every call in api.ts is answered here from in-memory
// sample data. Nothing is sent to the real server, and changes last until the
// page is refreshed.

import type {
  AdminAccount,
  Answer,
  Application,
  ApplicantListItem,
  Category,
  FAQItem,
  LeadershipMember,
  Question,
  Upload,
  User,
  UserRole,
} from './types';
import { faqs as builtInFaqs } from '../components/content';
import { DEMO_ROLE_KEY } from './demoFlag';
import { handleJobs, NOT_HANDLED } from './demoJobs';

export { DEMO_ENABLED, DEMO_TOKEN, endDemo, isDemoSession } from './demoFlag';

// Roles offered on the demo page, with where each one lands.
export const DEMO_ROLES: { role: UserRole; title: string; who: string; sees: string[]; home: string }[] = [
  {
    role: 'applicant',
    title: 'Applicant',
    who: 'Grace Wanjiku, part-way through an application',
    sees: ['Personal next steps, interviews and offers', 'Jobs board, saved jobs and alerts', 'Onboarding checklist after a hire'],
    home: '/dashboard',
  },
  {
    role: 'employer',
    title: 'Employer',
    who: 'Wanjiru Kamau, talent lead at Safari Fintech',
    sees: ['Post jobs, then pay by M-Pesa or card', 'Schedule interviews and send offers', 'Onboard new hires; track views and hires'],
    home: '/employer/dashboard',
  },
  {
    role: 'admin',
    title: 'Admin',
    who: 'Peter Otieno, recruitment staff',
    sees: ['Personal work queue and team activity', 'Approve job ads; onboard new hires', 'Sector analysis and user journeys'],
    home: '/admin/dashboard',
  },
  {
    role: 'superadmin',
    title: 'Superadmin',
    who: 'Amina Hassan, managing director',
    sees: ['Business overview: revenue, growth, funnel', 'Decisions waiting, employers, payments', 'Everything an admin sees, plus users and roles'],
    home: '/superadmin/overview',
  },
]

export function startDemo(role: UserRole): User {
  localStorage.setItem(DEMO_ROLE_KEY, role);
  return demoUsers[role];
}

function currentRole(): UserRole {
  const role = localStorage.getItem(DEMO_ROLE_KEY);
  return role === 'admin' || role === 'superadmin' || role === 'employer' ? role : 'applicant';
}

// ---------- Sample data ----------

const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (days: number, hour = 10) => {
  const d = new Date(now - days * DAY);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
};
let nextId = 1000;
const newId = (prefix: string) => `${prefix}-${nextId++}`;

const demoUsers: Record<UserRole, User> = {
  applicant: { id: 'u-applicant', email: 'grace.wanjiku@example.com', full_name: 'Grace Wanjiku', role: 'applicant', is_active: true, created_at: daysAgo(6) },
  admin: { id: 'u-admin', email: 'peter.otieno@avenyraglobal.com', full_name: 'Peter Otieno', role: 'admin', is_active: true, created_at: daysAgo(210) },
  superadmin: { id: 'u-super', email: 'amina.hassan@avenyraglobal.com', full_name: 'Amina Hassan', role: 'superadmin', is_active: true, created_at: daysAgo(400) },
  employer: { id: 'u-employer', email: 'wanjiru.kamau@safarifintech.co.ke', full_name: 'Wanjiru Kamau', role: 'employer', is_active: true, created_at: daysAgo(75) },
};

let categories: Category[] = [
  { id: 'c-fin', name: 'Finance & Accounting', order_index: 0, is_active: true },
  { id: 'c-soft', name: 'Software Engineering', order_index: 1, is_active: true },
  { id: 'c-cs', name: 'Customer Service', order_index: 2, is_active: true },
  { id: 'c-hr', name: 'Human Resources', order_index: 3, is_active: true },
  { id: 'c-sales', name: 'Sales & Marketing', order_index: 4, is_active: true },
  { id: 'c-ops', name: 'Operations & Logistics', order_index: 5, is_active: true },
];

let questions: Question[] = [
  { id: 'q-exp', prompt: 'How many years of relevant work experience do you have, and in which roles?', order_index: 0, is_active: true },
  { id: 'q-why', prompt: 'Why are you interested in this career field?', order_index: 1, is_active: true },
  { id: 'q-avail', prompt: 'When could you start, and do you prefer on-site, hybrid or remote work?', order_index: 2, is_active: true },
  { id: 'q-salary', prompt: 'What are your salary expectations (KES per month)?', order_index: 3, is_active: false },
];

// Sample screening answers that fit each career field.
const FIELD_ANSWERS: Record<string, { exp: string; why: string }> = {
  'c-fin': { exp: 'Four years: two as an accounts assistant and two as an accountant at a logistics firm in Nairobi.', why: 'I enjoy working with numbers and want to grow into financial analysis and reporting.' },
  'c-soft': { exp: 'Three years building web applications with React and Python for a fintech startup.', why: 'I like building products people use every day and want to work with international teams.' },
  'c-cs': { exp: 'Five years in customer support, including two as a team lead in a telecom contact centre.', why: 'Helping customers reach a resolution quickly is what I do best.' },
  'c-hr': { exp: 'Two years as an HR assistant handling recruitment, onboarding and leave records.', why: 'I want to help organisations hire well and look after their people.' },
  'c-sales': { exp: 'Six years in B2B sales, most recently managing key accounts for an FMCG distributor.', why: 'I enjoy building client relationships and growing revenue in new markets.' },
  'c-ops': { exp: 'Four years coordinating warehouse and last-mile delivery operations.', why: 'I like making operations run smoothly and solving problems on the ground.' },
};
const AVAILABILITY = [
  'I can start within two weeks and prefer a hybrid arrangement.',
  'Available immediately; open to fully remote work.',
  'One month notice period; on-site work suits me well.',
];

function sampleAnswer(questionId: string, categoryId: string | null, index: number): string {
  const field = FIELD_ANSWERS[categoryId ?? ''] ?? FIELD_ANSWERS['c-fin'];
  if (questionId === 'q-exp') return field.exp;
  if (questionId === 'q-why') return field.why;
  return AVAILABILITY[index % AVAILABILITY.length];
}

interface DemoApplicant {
  user: ApplicantListItem;
  application: Application;
  answers: Answer[];
  uploads: Upload[];
}

const people: [string, string, string, string | null, number, number | null][] = [
  // name, email user, category, location, created days ago, submitted days ago (null = in progress)
  ['Brian Kiprop', 'brian.kiprop', 'c-soft', 'Eldoret', 1, null],
  ['Faith Achieng', 'faith.achieng', 'c-fin', 'Kisumu', 2, 1],
  ['Kevin Mwangi', 'kevin.mwangi', 'c-soft', 'Nairobi', 2, 2],
  ['Mercy Njeri', 'mercy.njeri', 'c-cs', 'Thika', 3, null],
  ['Dennis Omondi', 'dennis.omondi', 'c-sales', 'Mombasa', 4, 3],
  ['Lucy Wambui', 'lucy.wambui', 'c-hr', 'Nairobi', 5, 4],
  ['Samuel Kariuki', 'samuel.kariuki', 'c-ops', 'Nakuru', 7, 6],
  ['Esther Chebet', 'esther.chebet', 'c-fin', 'Nairobi', 8, 7],
  ['Joseph Mutua', 'joseph.mutua', 'c-cs', 'Machakos', 9, null],
  ['Ann Atieno', 'ann.atieno', 'c-soft', 'Remote', 11, 10],
  ['Victor Kimani', 'victor.kimani', 'c-sales', 'Nairobi', 13, 12],
  ['Purity Nyambura', 'purity.nyambura', 'c-hr', 'Nyeri', 15, 14],
  ['Collins Wekesa', 'collins.wekesa', 'c-ops', 'Kakamega', 18, null],
  ['Sharon Jepkosgei', 'sharon.jepkosgei', 'c-cs', 'Eldoret', 21, 19],
  ['Ian Ndegwa', 'ian.ndegwa', 'c-fin', 'Nairobi', 26, 24],
  ['Diana Akinyi', 'diana.akinyi', 'c-soft', 'Kisumu', 33, 30],
];

// More applicants spread over three months, so the analytics have something
// to show. Generated deterministically from name lists.
{
  const first = ['Wanjiru', 'Otieno', 'Achieng', 'Kamau', 'Njoki', 'Mutiso', 'Chepkoech', 'Barasa', 'Nduta', 'Kiplagat', 'Awino', 'Gitau', 'Muthoni', 'Odhiambo', 'Jeruto', 'Karanja', 'Wairimu', 'Okoth', 'Nyokabi', 'Rotich', 'Adhiambo', 'Mwangi', 'Wangari', 'Kibet', 'Moraa', 'Ouma', 'Nafula', 'Kimutai', 'Atieno', 'Macharia', 'Waithera', 'Onyango', 'Cherono', 'Njuguna'];
  const last = ['Mburu', 'Omondi', 'Kariuki', 'Wekesa', 'Chege', 'Koech', 'Mutua', 'Ndungu', 'Owino', 'Langat', 'Maina', 'Juma', 'Kirui', 'Nyaga', 'Ochieng', 'Biwott', 'Waweru'];
  const fields = ['c-fin', 'c-soft', 'c-cs', 'c-hr', 'c-sales', 'c-ops', 'c-cs', 'c-soft', 'c-fin', 'c-ops'];
  const towns = ['Nairobi', 'Nairobi', 'Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Thika', 'Nyeri', 'Machakos', 'Kakamega', 'Remote'];
  first.forEach((f, i) => {
    const l = last[(i * 7) % last.length];
    const created = 3 + Math.round((i / first.length) * 85) + (i % 3);
    const submitted = i % 5 === 3 ? null : Math.max(0, created - 1 - (i % 4));
    people.push([`${f} ${l}`, `${f}.${l}`.toLowerCase(), fields[i % fields.length], towns[(i * 5) % towns.length], created, submitted]);
  });
}

const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? null;

function buildApplicant([name, handle, cat, location, created, submitted]: (typeof people)[number], index: number): DemoApplicant {
  const id = `u-app-${index}`;
  const complete = submitted !== null || index % 2 === 0;
  const answered = questions.filter((q) => q.is_active).slice(0, complete ? 3 : 1);
  return {
    user: {
      id,
      email: `${handle}@example.com`,
      full_name: name,
      is_active: index !== 12,
      created_at: daysAgo(created, 9 + (index % 8)),
      category_id: cat,
      category_name: categoryName(cat),
      location,
      submitted_at: submitted === null ? null : daysAgo(submitted, 11 + (index % 6)),
    },
    application: {
      category_id: cat,
      category_name: categoryName(cat),
      phone: `+254 7${String(10 + index).padStart(2, '0')} ${String(100 + index * 7).slice(-3)} ${String(400 + index * 13).slice(-3)}`,
      location,
      submitted_at: submitted === null ? null : daysAgo(submitted, 11 + (index % 6)),
      updated_at: daysAgo(submitted ?? created, 12),
    },
    answers: answered.map((q, i) => ({
      question_id: q.id,
      question_prompt: q.prompt,
      response_text: sampleAnswer(q.id, cat, index + i),
      updated_at: daysAgo(submitted ?? created, 12),
    })),
    uploads: complete
      ? [{ id: `up-${index}`, original_filename: `${name.replace(' ', '_')}_CV.pdf`, content_type: 'application/pdf', size_bytes: 180_000 + index * 9_000, uploaded_at: daysAgo(submitted ?? created, 11) }]
      : [],
  };
}

let applicants: DemoApplicant[] = people.map(buildApplicant);

// The signed-in demo applicant: part-way through, so the dashboard shows progress.
let myApplication: Application = {
  category_id: 'c-fin',
  category_name: 'Finance & Accounting',
  phone: '+254 712 345 678',
  location: 'Nairobi',
  submitted_at: null,
  updated_at: daysAgo(1),
};
let myAnswers: Answer[] = [
  { question_id: 'q-exp', question_prompt: questions[0].prompt, response_text: sampleAnswer('q-exp', 'c-fin', 0), updated_at: daysAgo(1) },
];
let myUploads: Upload[] = [];

let staff: AdminAccount[] = [
  { ...demoUsers.superadmin },
  { ...demoUsers.admin },
  { id: 'u-staff-3', email: 'joyce.muthoni@avenyraglobal.com', full_name: 'Joyce Muthoni', role: 'admin', is_active: true, created_at: daysAgo(150) },
  { id: 'u-staff-4', email: 'daniel.kiptoo@avenyraglobal.com', full_name: 'Daniel Kiptoo', role: 'admin', is_active: false, created_at: daysAgo(320) },
  ...applicants.slice(0, 4).map((a) => ({ id: a.user.id, email: a.user.email, full_name: a.user.full_name, role: 'applicant' as const, is_active: a.user.is_active, created_at: a.user.created_at })),
];

let faq: FAQItem[] = builtInFaqs.map((item, i) => ({ id: `f-${i}`, question: item.question, answer: item.answer, order_index: i, is_active: true }));

let leadership: LeadershipMember[] = [
  { id: 'l-1', name: 'Amina Hassan', title: 'Managing Director', bio: 'Leads Avenyra Global with over 12 years in human capital advisory and workforce operations across East Africa.', photo_url: null, order_index: 0, is_active: true },
  { id: 'l-2', name: 'Peter Otieno', title: 'Head of Recruitment', bio: 'Builds hiring programmes for Kenyan and international organisations, from first specialist hires to full teams.', photo_url: null, order_index: 1, is_active: false },
];

// ---------- Request handling ----------

export class DemoError {
  status: number;
  message: string;
  constructor(status: number, message: string) {
    this.status = status;
    this.message = message;
  }
}

function body<T>(options: RequestInit): T {
  try {
    return JSON.parse(String(options.body ?? '{}')) as T;
  } catch {
    return {} as T;
  }
}

const byOrder = <T extends { order_index: number }>(items: T[]) => [...items].sort((a, b) => a.order_index - b.order_index);

function applicantDetail(a: DemoApplicant) {
  const demoCv = `${import.meta.env.BASE_URL}demo/sample-cv.pdf`;
  return {
    user: { id: a.user.id, email: a.user.email, full_name: a.user.full_name, is_active: a.user.is_active, created_at: a.user.created_at },
    application: a.application,
    answers: a.answers,
    uploads: a.uploads.map((u) => ({ ...u, download_url: demoCv })),
  };
}

function crud<T extends { id: string }>(list: T[], id: string | undefined, method: string, data: Partial<T>, create: () => T) {
  if (method === 'GET') return { list };
  if (method === 'POST') {
    const item = create();
    return { list: [...list, item], result: item };
  }
  const item = list.find((x) => x.id === id);
  if (!item) throw new DemoError(404, 'Not found.');
  if (method === 'PATCH') {
    const updated = { ...item, ...data };
    return { list: list.map((x) => (x.id === id ? updated : x)), result: updated };
  }
  if (method === 'DELETE') return { list: list.filter((x) => x.id !== id), result: undefined };
  throw new DemoError(405, 'Not supported in demo mode.');
}

// Answers one API call the way the real backend would, from the sample data.
// `anonymous`: a signed-out visitor browsing the public jobs marketplace,
// which only demo data can answer for now (see isPublicMarketplacePath).
export async function demoRequest<T>(path: string, options: RequestInit = {}, anonymous = false): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 180)); // feel like a network call
  const result = handle(path, options, anonymous);
  // Return a fresh copy, as a real server would. Handing out the stored
  // objects themselves lets pages see in-place edits as "unchanged", so React
  // skips re-rendering after a save.
  return (result === undefined ? undefined : structuredClone(result)) as T;
}

const VISITOR: User = { id: 'visitor', email: '', full_name: 'Visitor', role: 'applicant', is_active: true, created_at: new Date(now).toISOString() };

function handle(fullPath: string, options: RequestInit, anonymous: boolean): unknown {
  const method = (options.method ?? 'GET').toUpperCase();
  const [path, query = ''] = fullPath.split('?');
  const params = new URLSearchParams(query);
  const seg = path.split('/').filter(Boolean);
  const role = currentRole();
  const me = demoUsers[role];

  // Jobs marketplace (employers, job ads, payments, analytics): lib/demoJobs.ts
  const jobsResult = handleJobs({ method, path, seg, params, data: body<Record<string, unknown>>(options) }, {
    role: anonymous ? 'visitor' : role,
    me: anonymous ? VISITOR : me,
    users: demoUsers,
    sectors: categories,
    applicants: [
      ...applicants.map((a) => a.user),
      {
        id: demoUsers.applicant.id, email: demoUsers.applicant.email, full_name: demoUsers.applicant.full_name, is_active: true,
        created_at: demoUsers.applicant.created_at, category_id: myApplication.category_id, category_name: myApplication.category_name,
        location: myApplication.location, submitted_at: myApplication.submitted_at,
      },
    ],
    now,
    daysAgo,
    newId,
    fail: (status, message) => { throw new DemoError(status, message); },
    setEmployerUser: (user) => { demoUsers.employer = user; },
  });
  if (jobsResult !== NOT_HANDLED) return jobsResult;
  if (anonymous) {
    // Sectors for the job board filter, matching the demo jobs' sectors.
    if (path === '/categories') return byOrder(categories).filter((c) => c.is_active);
    throw new DemoError(404, 'Not found.');
  }

  // Public
  if (path === '/health') return { status: 'ok' };
  if (path === '/site/faq') return byOrder(faq).filter((f) => f.is_active);
  if (path === '/site/leadership') return byOrder(leadership).filter((l) => l.is_active);

  // Account
  if (path === '/auth/me') {
    if (method === 'GET') return me;
    if (method === 'PATCH') {
      demoUsers[role] = { ...me, ...body<Partial<User>>(options) };
      return demoUsers[role];
    }
    if (method === 'DELETE') throw new DemoError(400, 'Accounts can’t be deleted in demo mode.');
  }
  if (path === '/auth/change-password') return { message: 'Password changed (demo only, nothing was saved).' };
  if (seg[0] === 'auth') throw new DemoError(400, 'This isn’t available in demo mode. Exit the demo to sign in for real.');

  // Applicant
  if (path === '/categories') return byOrder(categories).filter((c) => c.is_active);
  if (path === '/questions') return byOrder(questions).filter((q) => q.is_active);
  if (path === '/application/me') {
    if (method === 'PUT') {
      const data = body<Partial<Application>>(options);
      myApplication = { ...myApplication, ...data, category_name: categoryName(data.category_id ?? myApplication.category_id), updated_at: new Date().toISOString() };
    }
    return myApplication;
  }
  if (path === '/application/me/submit') {
    if (!myApplication.category_id) throw new DemoError(400, 'Choose a career field before submitting.');
    myApplication = { ...myApplication, submitted_at: new Date().toISOString() };
    return myApplication;
  }
  if (path === '/answers') {
    const { answers } = body<{ answers: { question_id: string; response_text: string }[] }>(options);
    for (const a of answers ?? []) {
      const q = questions.find((x) => x.id === a.question_id);
      const entry = { question_id: a.question_id, question_prompt: q?.prompt ?? '', response_text: a.response_text, updated_at: new Date().toISOString() };
      myAnswers = [...myAnswers.filter((x) => x.question_id !== a.question_id), entry];
    }
    return myAnswers;
  }
  if (path === '/answers/me') return myAnswers;
  if (path === '/uploads/confirm') {
    const data = body<{ filename: string; content_type: string; size_bytes: number }>(options);
    const upload: Upload = { id: newId('up'), original_filename: data.filename, content_type: data.content_type, size_bytes: data.size_bytes, uploaded_at: new Date().toISOString() };
    myUploads = [...myUploads, upload];
    return upload;
  }
  if (path === '/uploads/me') return myUploads;

  // Admin (admin + superadmin)
  if (seg[0] === 'admin' || seg[0] === 'superadmin') {
    if (role === 'applicant') throw new DemoError(403, 'Not allowed.');
    if (seg[0] === 'superadmin' && role !== 'superadmin') throw new DemoError(403, 'Not allowed.');
  }

  if (path === '/admin/dashboard-stats') {
    const counts = new Map<string, number>();
    for (const a of applicants) {
      const name = a.user.category_name ?? 'Not selected';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const submitted = applicants.filter((a) => a.user.submitted_at).length;
    return {
      total_applicants: applicants.length,
      submitted_count: submitted,
      in_progress_count: applicants.length - submitted,
      by_category: [...counts].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
      recent_applicants: [...applicants].sort((a, b) => b.user.created_at.localeCompare(a.user.created_at)).slice(0, 5).map((a) => a.user),
    };
  }

  if (seg[0] === 'admin' && seg[1] === 'applicants') {
    const id = seg[2];
    if (!id && method === 'GET') {
      const cat = params.get('category_id');
      const loc = params.get('location')?.toLowerCase();
      const from = params.get('submitted_from');
      const to = params.get('submitted_to');
      return applicants
        .map((a) => a.user)
        .filter((u) => !cat || u.category_id === cat)
        .filter((u) => !loc || (u.location ?? '').toLowerCase().includes(loc))
        .filter((u) => !from || (u.submitted_at && u.submitted_at.slice(0, 10) >= from))
        .filter((u) => !to || (u.submitted_at && u.submitted_at.slice(0, 10) <= to))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
    if (!id && method === 'POST') {
      const data = body<{ email: string; full_name: string }>(options);
      const created = new Date().toISOString();
      const a: DemoApplicant = {
        user: { id: newId('u-app'), email: data.email, full_name: data.full_name, is_active: true, created_at: created, category_id: null, category_name: null, location: null, submitted_at: null },
        application: { category_id: null, category_name: null, phone: null, location: null, submitted_at: null, updated_at: created },
        answers: [],
        uploads: [],
      };
      applicants = [a, ...applicants];
      return applicantDetail(a).user;
    }
    const a = applicants.find((x) => x.user.id === id);
    if (!a) throw new DemoError(404, 'Applicant not found.');
    if (seg[3] === 'application' && method === 'PATCH') {
      const data = body<Partial<Application>>(options);
      a.application = { ...a.application, ...data, category_name: categoryName(data.category_id ?? a.application.category_id), updated_at: new Date().toISOString() };
      a.user = { ...a.user, category_id: a.application.category_id, category_name: a.application.category_name, location: a.application.location };
      return applicantDetail(a);
    }
    if (method === 'PATCH') {
      a.user = { ...a.user, ...body<Partial<ApplicantListItem>>(options) };
      return applicantDetail(a).user;
    }
    return applicantDetail(a);
  }

  if (seg[0] === 'admin' && seg[1] === 'categories') {
    const data = body<Partial<Category>>(options);
    const r = crud(categories, seg[2], method, data, () => ({ id: newId('c'), name: data.name ?? 'New field', order_index: data.order_index ?? categories.length, is_active: true }));
    categories = r.list;
    return r.result ?? byOrder(categories);
  }
  if (seg[0] === 'admin' && seg[1] === 'questions') {
    const data = body<Partial<Question>>(options);
    const r = crud(questions, seg[2], method, data, () => ({ id: newId('q'), prompt: data.prompt ?? 'New question', order_index: data.order_index ?? questions.length, is_active: true }));
    questions = r.list;
    return r.result ?? byOrder(questions);
  }

  // Superadmin
  if (seg[0] === 'superadmin' && seg[1] === 'users') {
    const data = body<Partial<AdminAccount>>(options);
    if (seg[2] === me.id && method !== 'GET') throw new DemoError(400, 'You can’t change your own account here.');
    const r = crud(staff, seg[2], method, data, () => ({ id: newId('u'), email: data.email ?? '', full_name: data.full_name ?? '', role: data.role ?? 'admin', is_active: true, created_at: new Date().toISOString() }));
    staff = r.list;
    return r.result ?? staff;
  }
  if (seg[0] === 'superadmin' && seg[1] === 'faq') {
    const data = body<Partial<FAQItem>>(options);
    const r = crud(faq, seg[2], method, data, () => ({ id: newId('f'), question: data.question ?? '', answer: data.answer ?? '', order_index: data.order_index ?? faq.length, is_active: true }));
    faq = r.list;
    return r.result ?? byOrder(faq);
  }
  if (seg[0] === 'superadmin' && seg[1] === 'leadership') {
    const data = body<Partial<LeadershipMember>>(options);
    const r = crud(leadership, seg[2], method, data, () => ({ id: newId('l'), name: data.name ?? '', title: data.title ?? '', bio: data.bio ?? '', photo_url: data.photo_url ?? null, order_index: data.order_index ?? leadership.length, is_active: true }));
    leadership = r.list;
    return r.result ?? byOrder(leadership);
  }

  throw new DemoError(404, `Demo mode has no sample data for ${method} ${path}.`);
}
