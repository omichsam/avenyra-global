// Jobs marketplace types (prototype). Served by demo mode only for now; the
// real backend doesn't provide these yet.

import type { UserRole } from './types';

export type WorkType = 'Full-time' | 'Contract' | 'Remote' | 'Hybrid';
export type JobPlan = 'standard' | 'featured';
export type JobStatus = 'pending_payment' | 'pending_review' | 'live' | 'rejected' | 'closed';
export type ApplicationStage = 'applied' | 'screening' | 'shortlisted' | 'interview' | 'offer' | 'hired' | 'rejected';
export type PaymentMethod = 'M-Pesa' | 'Card';
export type AcquisitionSource = 'Google search' | 'LinkedIn' | 'Referral' | 'Job board' | 'Facebook' | 'Direct';

export const STAGE_ORDER: ApplicationStage[] = ['applied', 'screening', 'shortlisted', 'interview', 'offer', 'hired'];
export const STAGE_LABEL: Record<ApplicationStage, string> = {
  applied: 'Applied',
  screening: 'Screening',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  offer: 'Offer',
  hired: 'Hired',
  rejected: 'Not selected',
};
export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  pending_payment: 'Awaiting payment',
  pending_review: 'Awaiting approval',
  live: 'Live',
  rejected: 'Rejected',
  closed: 'Closed',
};

export interface Employer {
  id: string;
  name: string;
  industry: string;
  size: string;
  location: string;
  website: string | null;
  about: string;
  contact_user_id: string;
  is_active: boolean;
  created_at: string;
}

export interface Job {
  id: string;
  employer_id: string;
  employer_name: string;
  title: string;
  sector_id: string;
  sector_name: string;
  location: string;
  work_type: WorkType;
  salary_min: number | null;
  salary_max: number | null;
  description: string;
  requirements: string[];
  plan: JobPlan;
  status: JobStatus;
  rejection_reason: string | null;
  views: number;
  applications: number;
  created_at: string;
  published_at: string | null;
  expires_at: string | null;
}

export interface StageEvent {
  stage: ApplicationStage;
  at: string;
  by: string;
}

export interface JobApplicationRecord {
  id: string;
  job_id: string;
  job_title: string;
  employer_name: string;
  applicant_id: string;
  applicant_name: string;
  applicant_location: string | null;
  stage: ApplicationStage;
  applied_at: string;
  history: StageEvent[];
}

export interface JobViewer {
  my_application: JobApplicationRecord | null;
  can_apply: boolean;
  is_owner: boolean;
  can_moderate: boolean;
}

export interface DailyPoint {
  day: string;
  views: number;
  applications: number;
}

export interface JobInsights {
  job: Job;
  employer: Employer;
  daily: DailyPoint[];
  funnel: { label: string; value: number }[];
  stages: { stage: ApplicationStage; count: number }[];
  applicants: JobApplicationRecord[];
  sources: { name: string; count: number }[];
}

export interface Payment {
  id: string;
  employer_id: string;
  employer_name: string;
  job_ids: string[];
  plan: JobPlan;
  amount: number;
  method: PaymentMethod;
  reference: string;
  status: 'paid' | 'failed';
  created_at: string;
}

export interface PlanInfo {
  id: JobPlan;
  name: string;
  price: number;
  days: number;
  perks: string[];
}

export interface EmployerDashboard {
  employer: Employer;
  totals: { live: number; pending_payment: number; pending_review: number; views: number; applications: number; hired: number; spend: number };
  jobs: Job[];
  recent_applications: JobApplicationRecord[];
  daily: DailyPoint[];
}

export interface SectorInsight {
  sector_id: string;
  sector: string;
  live_jobs: number;
  total_jobs: number;
  applications: number;
  applicants_per_job: number;
  views: number;
  conversion: number;
  hires: number;
  median_salary: number | null;
  top_locations: { name: string; count: number }[];
  talent_pool: number;
}

export interface JourneyEvent {
  at: string;
  title: string;
  detail: string;
  kind: 'acquisition' | 'account' | 'application' | 'job' | 'payment' | 'moderation' | 'outcome';
}

export interface JourneySummary {
  user_id: string;
  name: string;
  email: string;
  role: UserRole;
  source: AcquisitionSource;
  first_seen: string;
  stage: string;
  stage_index: number;
  stage_count: number;
  last_activity: string;
}

export interface JourneyDetail extends JourneySummary {
  stages: { label: string; reached_at: string | null }[];
  events: JourneyEvent[];
  metrics: { label: string; value: string }[];
  related: { label: string; href: string; meta: string }[];
}

export interface RevenueReport {
  total: number;
  this_month: number;
  payments_count: number;
  average_order: number;
  by_week: { week: string; amount: number }[];
  by_plan: { name: string; amount: number }[];
  by_method: { name: string; amount: number }[];
  by_employer: { name: string; amount: number }[];
  payments: Payment[];
  plans: PlanInfo[];
}

export interface EmployerSummary extends Employer {
  jobs: number;
  live_jobs: number;
  applications: number;
  spend: number;
  contact_name: string;
  contact_email: string;
}

export interface JobInput {
  title: string;
  sector_id: string;
  location: string;
  work_type: WorkType;
  salary_min: number | null;
  salary_max: number | null;
  description: string;
  requirements: string[];
}

// ---------- Hiring processes after shortlisting (prototype) ----------

export type InterviewMode = 'Video call' | 'In person' | 'Phone';
export type InterviewStatus = 'scheduled' | 'confirmed' | 'reschedule_requested' | 'completed' | 'cancelled';
export type OfferStatus = 'sent' | 'accepted' | 'declined';
export type OnboardingOwner = 'applicant' | 'avenyra' | 'employer';

export interface Interview {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string;
  employer_name: string;
  applicant_id: string;
  applicant_name: string;
  at: string;
  mode: InterviewMode;
  location: string;
  status: InterviewStatus;
  scheduled_by: string;
}

export interface Offer {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string;
  employer_name: string;
  applicant_id: string;
  applicant_name: string;
  salary: number;
  start_date: string;
  status: OfferStatus;
  sent_at: string;
  responded_at: string | null;
}

export interface OnboardingItem {
  key: string;
  label: string;
  owner: OnboardingOwner;
  done_at: string | null;
  done_by: string | null;
}

export interface Placement {
  id: string;
  application_id: string;
  job_id: string;
  job_title: string;
  employer_name: string;
  applicant_id: string;
  applicant_name: string;
  start_date: string;
  salary: number;
  items: OnboardingItem[];
  created_at: string;
}

export interface JobAlert {
  id: string;
  sector_id: string | null;
  sector_name: string | null;
  location: string | null;
  created_at: string;
  matches: number;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  href: string;
  at: string;
  read: boolean;
}

// One item in a personalised "next steps" list.
export interface Task {
  id: string;
  title: string;
  detail: string;
  href: string;
  tone: 'urgent' | 'normal';
  cta: string;
}

export interface ApplicantHome {
  tasks: Task[];
  profile_strength: number;
  interviews: Interview[];
  offers: Offer[];
  placement: Placement | null;
  applications: JobApplicationRecord[];
  saved: Job[];
  alerts: JobAlert[];
  recommended: Job[];
  stats: { applied: number; in_progress: number; interviews: number; offers: number };
}

export interface EmployerHome {
  tasks: Task[];
  interviews: Interview[];
  offers: Offer[];
  placements: Placement[];
  shortlisted: JobApplicationRecord[];
}

export interface AdminHome {
  tasks: Task[];
  interviews_today: Interview[];
  placements: Placement[];
  my_week: { label: string; value: number }[];
  team_activity: { at: string; who: string; what: string; href: string }[];
}

export interface SuperadminOverview {
  kpis: { label: string; value: string; hint: string; delta: number | null; deltaText: string | null }[];
  funnel: { label: string; value: number }[];
  users_by_role: { label: string; value: number }[];
  monthly_revenue: { month: string; amount: number }[];
  monthly_signups: { month: string; applicants: number; employers: number }[];
  decisions: Task[];
  team_activity: { at: string; who: string; what: string; href: string }[];
  top_employers: { name: string; value: number }[];
}
