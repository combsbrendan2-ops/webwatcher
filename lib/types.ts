export type SourceType = 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters' | 'workday' | 'generic';

export interface SourceConfig {
  type: SourceType;
  feedUrl: string;
  boardId?: string;
}

export interface FetchedPosting {
  externalId: string;
  title: string;
  location?: string;
  url: string;
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export interface Company {
  id: string;
  name: string;
  careers_url: string;
  source: SourceConfig;
  baseline_done: boolean;
  consecutive_failures: number;
  last_checked_at: string | null;
  last_success_at: string | null;
}

export interface Portal {
  id: string;
  label: string;
  url: string;
  last_hash: string | null;
  last_snippet: string | null;
  changed_at: string | null;
  consecutive_failures: number;
}

export interface Alert {
  kind: 'posting' | 'portal';
  title: string;
  body: string;
  url: string;
}

export const APPLICATION_STATUSES = [
  'not_started',
  'applied',
  'online_assessment',
  'interview',
  'final_round',
  'offer',
  'rejected',
  'withdrawn',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface ApplicationRow {
  id?: string;
  company: string;
  role: string;
  category: string;
  location: string;
  link: string;
  status: ApplicationStatus;
  applied_on: string | null; // YYYY-MM-DD
  deadline: string | null; // YYYY-MM-DD
  contact: string;
  next_step: string;
  notes: string;
}
