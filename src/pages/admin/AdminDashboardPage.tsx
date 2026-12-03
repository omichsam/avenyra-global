import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import styles from './AdminDashboard.module.css';
import common from './admin-common.module.css';
import { listApplicants, ApiError } from '../../lib/api';
import type { ApplicantListItem } from '../../lib/types';
import { usePageMeta } from '../../lib/usePageMeta';
import { useAuth } from '../../context/AuthContext';
import { adminJobs } from '../../lib/jobsApi';
import AdminHomePanel from './AdminHomePanel';
import { greeting } from '../portal/portalFormat';
import type { Job } from '../../lib/jobsTypes';
import { Card, ColumnChart, Legend, RankedBars, StackedBars, StatRow, StatTile } from '../../components/charts/Charts';
import { SERIES, fmt } from '../../components/charts/format';

const DAY = 86_400_000;
const STALLED_DAYS = 7;

type RangeKey = '7' | '30' | '90' | 'all';
const RANGES: { key: RangeKey; label: string }[] = [
  { key: '7', label: 'Last 7 days' },
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
  { key: 'all', label: 'All time' },
];

const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const time = (iso: string) => new Date(iso).getTime();
const shortDate = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function median(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// ---------- Metrics for one date range ----------

function computeMetrics(items: ApplicantListItem[], range: RangeKey, now: number) {
  const days = range === 'all' ? null : Number(range);
  const start = days ? now - days * DAY : -Infinity;
  const prevStart = days ? start - days * DAY : -Infinity;
  const inRange = (iso: string | null, from: number, to: number) => !!iso && time(iso) >= from && time(iso) < to;

  const cohort = items.filter((a) => inRange(a.created_at, start, now + 1));
  const prevCohort = days ? items.filter((a) => inRange(a.created_at, prevStart, start)) : [];
  const submissions = items.filter((a) => inRange(a.submitted_at, start, now + 1));
  const prevSubmissions = days ? items.filter((a) => inRange(a.submitted_at, prevStart, start)) : [];

  const cohortSubmitted = cohort.filter((a) => a.submitted_at).length;
  const prevCohortSubmitted = prevCohort.filter((a) => a.submitted_at).length;
  const daysToSubmit = (list: ApplicantListItem[]) => median(list.map((a) => (time(a.submitted_at!) - time(a.created_at)) / DAY));

  // Trend buckets: daily up to 30 days, weekly beyond.
  const earliest = items.reduce((min, a) => Math.min(min, time(a.created_at)), now);
  const spanStart = days ? start : earliest - DAY;
  const bucketSize = (now - spanStart) / DAY <= 31 ? DAY : 7 * DAY;
  const bucketCount = Math.max(2, Math.ceil((now - spanStart) / bucketSize));
  const firstBucket = now - bucketCount * bucketSize;
  const trend = Array.from({ length: bucketCount }, (_, i) => ({ start: firstBucket + i * bucketSize, registered: 0, submitted: 0 }));
  const bucketOf = (iso: string) => Math.min(bucketCount - 1, Math.floor((time(iso) - firstBucket) / bucketSize));
  for (const a of items) {
    if (time(a.created_at) >= firstBucket) trend[bucketOf(a.created_at)].registered++;
    if (a.submitted_at && time(a.submitted_at) >= firstBucket) trend[bucketOf(a.submitted_at)].submitted++;
  }

  // Career fields (cohort), split submitted / in progress.
  const fields = new Map<string, { submitted: number; inProgress: number }>();
  for (const a of cohort) {
    const name = a.category_name ?? 'Not selected';
    const entry = fields.get(name) ?? { submitted: 0, inProgress: 0 };
    if (a.submitted_at) entry.submitted++;
    else entry.inProgress++;
    fields.set(name, entry);
  }
  const byField = [...fields].map(([name, v]) => ({ name, ...v, total: v.submitted + v.inProgress })).sort((a, b) => b.total - a.total);

  // Locations (cohort): top 5, the rest folded into "Other".
  const locs = new Map<string, number>();
  for (const a of cohort) locs.set(a.location || 'Not provided', (locs.get(a.location || 'Not provided') ?? 0) + 1);
  const sortedLocs = [...locs].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  const byLocation = sortedLocs.length > 6
    ? [...sortedLocs.slice(0, 5), { name: 'Other', count: sortedLocs.slice(5).reduce((s, l) => s + l.count, 0) }]
    : sortedLocs;

  // Recent activity within the range.
  const activity = [
    ...cohort.map((a) => ({ when: a.created_at, kind: 'registered' as const, person: a })),
    ...submissions.map((a) => ({ when: a.submitted_at!, kind: 'submitted' as const, person: a })),
  ].sort((a, b) => time(b.when) - time(a.when)).slice(0, 8);

  return {
    days,
    registered: cohort.length,
    prevRegistered: prevCohort.length,
    submitted: submissions.length,
    prevSubmitted: prevSubmissions.length,
    completion: pct(cohortSubmitted, cohort.length),
    prevCompletion: pct(prevCohortSubmitted, prevCohort.length),
    inProgress: cohort.length - cohortSubmitted,
    medianDays: daysToSubmit(submissions),
    prevMedianDays: daysToSubmit(prevSubmissions),
    funnel: [
      { label: 'Registered', value: cohort.length },
      { label: 'Chose a career field', value: cohort.filter((a) => a.category_id).length },
      { label: 'Submitted', value: cohortSubmitted },
    ],
    trend,
    bucketSize,
    byField,
    byLocation,
    activity,
  };
}

// ---------- Page ----------

export default function AdminDashboardPage() {
  usePageMeta({ title: 'Admin dashboard', noindex: true });
  const { user } = useAuth();
  const [items, setItems] = useState<ApplicantListItem[] | null>(null);
  const [pendingJobs, setPendingJobs] = useState<Job[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>('30');
  const [now] = useState(() => Date.now());

  useEffect(() => {
    listApplicants()
      .then(setItems)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load dashboard.'));
    // Jobs marketplace exists in demo builds only (prototype).
    if (__DEMO__) adminJobs('pending_review').then(setPendingJobs).catch(() => {});
  }, []);

  const m = useMemo(() => (items ? computeMetrics(items, range, now) : null), [items, range, now]);
  const attention = useMemo(() => {
    if (!items) return null;
    const stalled = items.filter((a) => !a.submitted_at && a.is_active && now - time(a.created_at) > STALLED_DAYS * DAY);
    return {
      stalled,
      noField: items.filter((a) => !a.category_id && a.is_active),
      inactive: items.filter((a) => !a.is_active),
    };
  }, [items, now]);

  if (error) return <p className={common.errorText}>{error}</p>;
  if (!items || !m || !attention) return <p className={common.pageSubtitle}>Loading dashboard…</p>;

  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase();
  const prevLabel = m.days ? `vs previous ${m.days} days` : null;
  const firstName = user?.full_name.split(' ')[0] ?? '';
  const bucketTitle = (ms: number) => (m.bucketSize === DAY ? shortDate(ms) : `Week of ${shortDate(ms)}`);

  return (
    <div className={styles.dashboard}>
      <div className={common.pageHeader}>
        <div>
          <h1>{firstName ? `${greeting()}, ${firstName}` : 'Dashboard'}</h1>
          <p className={common.pageSubtitle}>
            Your work queue first, then how applications are moving through the portal.
          </p>
        </div>
        <div className={styles.quickActions}>
          <Link to="/admin/applicants" className={common.secondaryBtn}>All applicants</Link>
          {__DEMO__ && <Link to="/admin/jobs" className={common.secondaryBtn}>Job ads</Link>}
          <Link to="/admin/builder" className={common.secondaryBtn}>Career builder</Link>
          {user?.role === 'superadmin' && <Link to="/superadmin/users" className={common.secondaryBtn}>Users</Link>}
        </div>
      </div>

      {/* Personal work queue, interviews, own week and team activity (prototype). */}
      {__DEMO__ && <AdminHomePanel />}

      {/* Needs attention: across all applicants, so it sits above the range filter. */}
      <section className={styles.attention} aria-label="Needs attention">
        {__DEMO__ && (
          <AttentionCard
            count={pendingJobs.length}
            title="Jobs awaiting approval"
            detail="Paid for by employers; review before they go live"
            people={pendingJobs.map((j) => ({ id: j.id, label: j.title, href: `/admin/jobs/${j.id}` }))}
          />
        )}
        <AttentionCard
          count={attention.stalled.length}
          title="Stalled applications"
          detail={`In progress for more than ${STALLED_DAYS} days`}
          people={attention.stalled.map((p) => ({ id: p.id, label: p.full_name, href: `/admin/applicants/${p.id}` }))}
        />
        <AttentionCard
          count={attention.noField.length}
          title="No career field chosen"
          detail="Can’t be submitted until a field is picked"
          people={attention.noField.map((p) => ({ id: p.id, label: p.full_name, href: `/admin/applicants/${p.id}` }))}
        />
        <AttentionCard
          count={attention.inactive.length}
          title="Deactivated accounts"
          detail="Hidden from applicants; reactivate if needed"
          people={attention.inactive.map((p) => ({ id: p.id, label: p.full_name, href: `/admin/applicants/${p.id}` }))}
        />
      </section>

      {/* Date range: scopes everything below. */}
      <div className={styles.filterRow} role="group" aria-label="Date range">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            className={`${styles.rangeBtn} ${range === r.key ? styles.rangeBtnActive : ''}`}
            aria-pressed={range === r.key}
            onClick={() => setRange(r.key)}
          >
            {r.label}
          </button>
        ))}
        <span className={styles.filterNote}>Figures below cover {rangeLabel}.</span>
      </div>

      <StatRow>
        <StatTile label="Applicants" value={fmt(m.registered)} hint="Registered in this period" delta={m.days ? m.registered - m.prevRegistered : null} deltaText={prevLabel} />
        <StatTile label="Submitted" value={fmt(m.submitted)} hint="Applications sent in" delta={m.days ? m.submitted - m.prevSubmitted : null} deltaText={prevLabel} />
        <StatTile label="Completion rate" value={`${m.completion}%`} hint="Of this period’s applicants" delta={m.days && m.prevRegistered ? m.completion - m.prevCompletion : null} deltaText={prevLabel} unit=" pts" />
        <StatTile label="In progress" value={fmt(m.inProgress)} hint="Registered, not yet submitted" />
        <StatTile
          label="Median time to submit"
          value={m.medianDays === null ? 'No data' : `${m.medianDays.toFixed(1)} days`}
          hint="From sign-up to submission"
          delta={m.days && m.medianDays !== null && m.prevMedianDays !== null ? Number((m.medianDays - m.prevMedianDays).toFixed(1)) : null}
          deltaText={prevLabel}
          upIsGood={false}
          unit=" days"
        />
      </StatRow>

      <Card
        title="Applications over time"
        subtitle={`${m.bucketSize === DAY ? 'Per day' : 'Per week'}, registrations and submissions`}
        actions={<Legend items={[{ label: 'Registrations', color: SERIES[0] }, { label: 'Submissions', color: SERIES[1] }]} />}
      >
        <ColumnChart
          buckets={m.trend.map((d) => ({ key: d.start, tick: shortDate(d.start), title: bucketTitle(d.start), values: [d.registered, d.submitted] }))}
          series={[{ name: 'Registrations', color: SERIES[0] }, { name: 'Submissions', color: SERIES[1] }]}
          ariaLabel={`Registrations and submissions ${m.bucketSize === DAY ? 'per day' : 'per week'}`}
          tableHeading={m.bucketSize === DAY ? 'Day' : 'Week starting'}
        />
      </Card>

      <div className={styles.twoCol}>
        <Card title="Application pipeline" subtitle="This period’s applicants, by how far they got">
          <RankedBars rows={m.funnel.map((f) => ({ label: f.label, value: f.value, note: `${pct(f.value, m.funnel[0].value)}%` }))} />
        </Card>
        <Card title="Top locations" subtitle="Where this period’s applicants are based">
          {m.byLocation.length ? <RankedBars rows={m.byLocation.map((l) => ({ label: l.name, value: l.count }))} /> : <p className={styles.empty}>No applicants in this period.</p>}
        </Card>
      </div>

      <Card
        title="Applicants by career field"
        subtitle="This period’s applicants, submitted and still in progress"
        actions={<Legend items={[{ label: 'In progress', color: SERIES[0] }, { label: 'Submitted', color: SERIES[1] }]} />}
      >
        {m.byField.length ? (
          <StackedBars
            names={['In progress', 'Submitted']}
            rows={m.byField.map((f) => ({ label: f.name, parts: [f.inProgress, f.submitted], note: `${f.submitted} submitted` }))}
          />
        ) : (
          <p className={styles.empty}>No applicants in this period.</p>
        )}
      </Card>

      <Card title="Recent activity" subtitle="Latest sign-ups and submissions in this period" actions={<Link to="/admin/applicants" className={styles.cardLink}>View all applicants →</Link>}>
        {m.activity.length ? (
          <ul className={styles.activity}>
            {m.activity.map((e) => (
              <li key={`${e.kind}-${e.person.id}`}>
                <span className={`${common.badge} ${e.kind === 'submitted' ? common.badgeGreen : common.badgeGray}`}>
                  {e.kind === 'submitted' ? 'Submitted' : 'Registered'}
                </span>
                <Link to={`/admin/applicants/${e.person.id}`} className={styles.activityName}>{e.person.full_name}</Link>
                <span className={styles.activityMeta}>{e.person.category_name ?? 'No field yet'}{e.person.location ? ` · ${e.person.location}` : ''}</span>
                <time className={styles.activityTime} dateTime={e.when}>{longDate(e.when)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No activity in this period.</p>
        )}
      </Card>
    </div>
  );
}

function AttentionCard({ count, title, detail, people }: { count: number; title: string; detail: string; people: { id: string; label: string; href: string }[] }) {
  return (
    <div className={`${styles.attentionCard} ${count === 0 ? styles.attentionClear : ''}`}>
      <div className={styles.attentionTop}>
        <span className={styles.attentionCount}>{count}</span>
        <div>
          <div className={styles.attentionTitle}>{title}</div>
          <div className={styles.attentionDetail}>{count === 0 ? 'Nothing to follow up' : detail}</div>
        </div>
      </div>
      {count > 0 && (
        <ul className={styles.attentionList}>
          {people.slice(0, 3).map((p) => (
            <li key={p.id}><Link to={p.href}>{p.label}</Link></li>
          ))}
          {count > 3 && <li className={styles.attentionMore}>+{count - 3} more</li>}
        </ul>
      )}
    </div>
  );
}
