import { APPLICATION_STATUSES, type ApplicationStatus } from './types';

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  not_started: 'Not started',
  applied: 'Applied',
  online_assessment: 'Online assessment',
  interview: 'Interview',
  final_round: 'Final round',
  offer: 'Offer',
  withdrawn: 'Withdrawn',
  rejected: 'Rejected',
};

/** Statuses where the application is still in play (submitted, no outcome yet). */
export const ACTIVE_STATUSES: readonly ApplicationStatus[] = ['applied', 'online_assessment', 'interview', 'final_round'];
/** Statuses where the process is over; deadlines no longer matter. */
export const CLOSED_STATUSES: readonly ApplicationStatus[] = ['offer', 'rejected', 'withdrawn'];

/** CSS color for a status's series mark (dot, bar segment). Text never uses it. */
export const statusColor = (s: ApplicationStatus) => `var(--s-${s})`;

/** Pipeline order for display: the order of APPLICATION_STATUSES with closed outcomes last. */
export const STATUS_ORDER: readonly ApplicationStatus[] = [
  ...APPLICATION_STATUSES.filter((s) => s !== 'withdrawn' && s !== 'rejected'),
  'withdrawn',
  'rejected',
];
