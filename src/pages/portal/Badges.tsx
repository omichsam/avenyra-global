import common from '../admin/admin-common.module.css';
import styles from './portal.module.css';
import { JOB_STATUS_LABEL, STAGE_LABEL, type ApplicationStage, type JobStatus } from '../../lib/jobsTypes';

const JOB_STATUS_CLASS: Record<JobStatus, string> = {
  pending_payment: common.badgeGold,
  pending_review: styles.badgePurple,
  live: common.badgeGreen,
  rejected: styles.badgeRed,
  closed: common.badgeGray,
};

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <span className={`${common.badge} ${JOB_STATUS_CLASS[status]}`}>{JOB_STATUS_LABEL[status]}</span>;
}

export function StageBadge({ stage }: { stage: ApplicationStage }) {
  const cls = stage === 'hired' ? common.badgeGreen : stage === 'rejected' ? styles.badgeRed : stage === 'applied' ? common.badgeGray : styles.badgePurple;
  return <span className={`${common.badge} ${cls}`}>{STAGE_LABEL[stage]}</span>;
}

export function FeaturedBadge() {
  return <span className={`${common.badge} ${common.badgeGold}`}>Featured</span>;
}

export function RoleBadge({ role }: { role: string }) {
  const label = role === 'superadmin' ? 'Superadmin' : role === 'admin' ? 'Admin' : role === 'employer' ? 'Employer' : 'Applicant';
  const cls = role === 'employer' ? common.badgeGold : role === 'applicant' ? styles.badgePurple : common.badgeGray;
  return <span className={`${common.badge} ${cls}`}>{label}</span>;
}
