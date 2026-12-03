// Jobs marketplace API (prototype). These endpoints are answered by demo mode
// (lib/demoJobs.ts); the real backend doesn't provide them yet, so the pages
// that use them are only registered in demo builds (see App.tsx).

import { request, jsonBody } from './api';
import type { User } from './types';
import type {
  ApplicationStage,
  Employer,
  EmployerDashboard,
  EmployerSummary,
  Job,
  JobApplicationRecord,
  JobInput,
  JobInsights,
  JobPlan,
  JobStatus,
  JobViewer,
  JourneyDetail,
  JourneySummary,
  Payment,
  PaymentMethod,
  PlanInfo,
  RevenueReport,
  SectorInsight,
  AppNotification,
  ApplicantHome,
  EmployerHome,
  AdminHome,
  SuperadminOverview,
  Interview,
  InterviewMode,
  Offer,
  Placement,
  JobAlert,
} from './jobsTypes';

export interface JobFilters {
  q?: string;
  sector?: string;
  location?: string;
  type?: string;
}

function qs(params: Record<string, string | undefined>) {
  const entries = Object.entries(params).filter((entry): entry is [string, string] => !!entry[1]);
  const s = new URLSearchParams(entries).toString();
  return s ? `?${s}` : '';
}

// Public and applicant
export const listJobs = (f: JobFilters = {}) => request<Job[]>(`/jobs${qs({ q: f.q, sector: f.sector, location: f.location, type: f.type })}`);
export const getJob = (id: string) => request<{ job: Job; employer: Employer; viewer: JobViewer; similar: Job[] }>(`/jobs/${id}`);
export const applyToJob = (id: string) => request<JobApplicationRecord>(`/jobs/${id}/apply`, { method: 'POST' });
export const myJobApplications = () => request<JobApplicationRecord[]>('/applications/me');
export const recommendedJobs = () => request<Job[]>('/jobs/recommended');
export const listPlans = () => request<PlanInfo[]>('/plans');

// Employer
export const registerEmployer = (data: { company: string; industry: string; size: string; location: string; full_name: string; email: string }) =>
  request<{ user: User; employer: Employer }>('/employer/register', jsonBody(data));
export const employerDashboard = () => request<EmployerDashboard>('/employer/dashboard');
export const employerJobs = () => request<Job[]>('/employer/jobs');
export const createJob = (data: JobInput) => request<Job>('/employer/jobs', jsonBody(data));
export const updateJob = (id: string, data: Partial<JobInput> & { status?: JobStatus }) => request<Job>(`/employer/jobs/${id}`, jsonBody(data, 'PATCH'));
export const deleteJob = (id: string) => request<void>(`/employer/jobs/${id}`, { method: 'DELETE' });
export const checkout = (data: { job_ids: string[]; plan: JobPlan; method: PaymentMethod; phone?: string }) =>
  request<Payment>('/employer/checkout', jsonBody(data));
export const employerPayments = () => request<Payment[]>('/employer/payments');
export const updateEmployerProfile = (data: Partial<Employer>) => request<Employer>('/employer/me', jsonBody(data, 'PATCH'));

// Job owner and admins
export const jobInsights = (id: string) => request<JobInsights>(`/jobs/${id}/insights`);
export const moveApplication = (id: string, stage: ApplicationStage) =>
  request<JobApplicationRecord>(`/job-applications/${id}`, jsonBody({ stage }, 'PATCH'));

// Admin
export const adminJobs = (status?: JobStatus) => request<Job[]>(`/admin/jobs${qs({ status })}`);
export const moderateJob = (id: string, status: 'live' | 'rejected' | 'closed', reason?: string) =>
  request<Job>(`/admin/jobs/${id}`, jsonBody({ status, reason }, 'PATCH'));
export const sectorInsights = () =>
  request<{ sectors: SectorInsight[]; totals: { jobs: number; live: number; applications: number; hires: number; views: number } }>('/admin/insights/sectors');
export const listJourneys = () => request<JourneySummary[]>('/admin/insights/journeys');
export const getJourney = (userId: string) => request<JourneyDetail>(`/admin/insights/journeys/${userId}`);

// Superadmin
export const revenueReport = () => request<RevenueReport>('/superadmin/revenue');
export const listEmployers = () => request<EmployerSummary[]>('/superadmin/employers');
export const setEmployerActive = (id: string, isActive: boolean) =>
  request<EmployerSummary>(`/superadmin/employers/${id}`, jsonBody({ is_active: isActive }, 'PATCH'));

// ---------- Hiring processes, notifications, personalised dashboards ----------

export const getNotifications = () => request<AppNotification[]>('/notifications');
export const markNotificationsRead = () => request<{ ok: boolean }>('/notifications/read-all', { method: 'POST' });

export const applicantHome = () => request<ApplicantHome>('/me/home');
export const employerHome = () => request<EmployerHome>('/employer/home');
export const adminHome = () => request<AdminHome>('/admin/home');
export const superadminOverview = () => request<SuperadminOverview>('/superadmin/overview');

export const jobProcess = (jobId: string) => request<{ interviews: Interview[]; offers: Offer[]; placements: Placement[] }>(`/jobs/${jobId}/process`);
export const scheduleInterview = (applicationId: string, data: { at: string; mode: InterviewMode; location: string }) =>
  request<Interview>(`/job-applications/${applicationId}/interview`, jsonBody(data));
export const sendOffer = (applicationId: string, data: { salary: number; start_date: string }) =>
  request<Offer>(`/job-applications/${applicationId}/offer`, jsonBody(data));
export const respondInterview = (id: string, action: 'confirm' | 'reschedule', note?: string) =>
  request<Interview>(`/interviews/${id}/respond`, jsonBody({ action, note }));
export const respondOffer = (id: string, accept: boolean) => request<Offer>(`/offers/${id}/respond`, jsonBody({ accept }));

export const myPlacement = () => request<Placement | null>('/onboarding/me');
export const adminPlacements = () => request<Placement[]>('/admin/placements');
export const setOnboardingItem = (placementId: string, key: string, done: boolean) =>
  request<Placement>(`/placements/${placementId}/items/${key}`, jsonBody({ done }, 'PATCH'));

export const saveJob = (jobId: string) => request<string[]>(`/saved-jobs/${jobId}`, { method: 'POST' });
export const unsaveJob = (jobId: string) => request<string[]>(`/saved-jobs/${jobId}`, { method: 'DELETE' });
export const listSavedJobs = () => request<string[]>('/saved-jobs');
export const createJobAlert = (data: { sector_id: string | null; sector_name: string | null; location: string | null }) => request<JobAlert[]>('/job-alerts', jsonBody(data));
export const deleteJobAlert = (id: string) => request<JobAlert[]>(`/job-alerts/${id}`, { method: 'DELETE' });
