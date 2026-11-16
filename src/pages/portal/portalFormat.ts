// Formatting helpers for the jobs marketplace pages.
import type { Job } from '../../lib/jobsTypes';

export const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
export const dateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}

export function salary(job: Pick<Job, 'salary_min' | 'salary_max'>) {
  const { salary_min: min, salary_max: max } = job;
  if (!min && !max) return 'Salary not stated';
  if (min && max) return `KES ${min.toLocaleString()} to ${max.toLocaleString()} a month`;
  return `KES ${(min ?? max)!.toLocaleString()} a month`;
}

export function daysLeft(job: Pick<Job, 'expires_at'>) {
  if (!job.expires_at) return null;
  return Math.max(0, Math.ceil((new Date(job.expires_at).getTime() - Date.now()) / 86_400_000));
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// "Good morning" / "Good afternoon" / "Good evening" for the viewer's clock.
export function greeting(date = new Date()) {
  const h = date.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export const weekdayTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const OWNER_LABEL = { applicant: 'New hire', avenyra: 'Avenyra', employer: 'Employer' } as const;
