/** Typed calls to the Maalbaan API (`/v1/manage/*`). The sign-in cookie is HttpOnly: this code never sees it. */

import { apiBaseFor, environment } from './environment';

const BASE: string = apiBaseFor(environment, import.meta.env.VITE_API_URL, import.meta.env.PROD);

export type LicenseState = 'active' | 'expiring' | 'grace' | 'expired' | 'suspended';

export interface License {
  state: LicenseState;
  daysLeft: number;
  graceLeft: number | null;
}

export interface Account {
  id: string;
  name: string;
  ownerName: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  plan: string;
  notes: string | null;
  status: 'active' | 'suspended';
  suspendedReason: string | null;
  licenseValidUntil: string;
  /** The account's plan never expires (Promotional): the saved end date is ignored while it stays on that plan. */
  neverExpires: boolean;
  graceDays: number;
  /** Munshi is switched on for this shop (the product-wide switch is separate). */
  munshiOn: boolean;
  createdAt: number;
  deviceCount: number;
  lastSeenAt: number | null;
  lastPaidOn: string | null;
  license: License;
}

export interface Device {
  id: string;
  name: string;
  created_at: number;
  last_seen_at: number | null;
  revoked_at: number | null;
}

export interface Payment {
  id: string;
  amount_pkr: number;
  kind: string;
  method: string;
  reference: string | null;
  paid_on: string;
  note: string | null;
  recorded_by: string;
  created_at: number;
}

export interface Plan {
  id: string;
  name: string;
  max_users: number;
  /** One-time licensing fee; empty until decided. */
  license_fee_pkr: number | null;
  monthly_price_pkr: number | null;
  /** A switched-off plan keeps its accounts but cannot be given to new ones. */
  enabled: boolean;
  /** Accounts on this plan have no end date (Promotional). */
  never_expires: boolean;
}

/** Saved bills of one kind: how many count, what they add up to, and how many were cancelled or reversed. */
export interface DocStats {
  count: number;
  amountPkr: number;
  cancelled: number;
  thisMonth: { count: number; amountPkr: number };
  firstAt: number | null;
  lastAt: number | null;
}

/** What one shop has done, counted from the records its devices have synced. Totals only. */
export interface AccountStats {
  sales: DocStats;
  purchases: DocStats;
  expenses: { count: number; amountPkr: number };
  products: { total: number; active: number };
  companies: number;
  distributors: number;
  customers: number;
  /** Everyone who can sign in (owners and salesmen together; the server cannot tell them apart). */
  people: number;
  salesmen: number;
  warehouses: number;
  accounts: number;
  synced: { records: number; lastAt: number | null };
}

export type DemoStatus = 'new' | 'contacted' | 'scheduled' | 'converted' | 'not_interested' | 'spam';

export interface DemoRequest {
  id: string;
  name: string;
  shop: string | null;
  phone: string;
  city: string | null;
  status: DemoStatus;
  notes: string | null;
  dealerId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface AuditEntry {
  id?: number;
  admin_name: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  detail: string | null;
  created_at: number;
}

/** owner: everything. staff: shops, money, Munshi and feedback. support: can look at shops and follow up demo requests only. */
export type Role = 'owner' | 'staff' | 'support';

export const ROLE_LABEL: Record<Role, string> = { owner: 'Owner', staff: 'Staff', support: 'Support' };

export interface Staff {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** 1 when this person has an authenticator app set up. */
  totp: number;
  active: number;
  created_at: number;
  last_login_at: number | null;
}

export interface Admin {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** This person has an authenticator app set up. */
  totp?: boolean;
  /** This sign-in may only set up the authenticator app (the panel requires one). */
  limited?: boolean;
}

export interface Overview {
  today: string;
  accounts: { total: number; active: number; expiring: number; grace: number; expired: number; suspended: number; trial: number };
  byPlan: { id: string; name: string; count: number }[];
  devices: { total: number; seenToday: number };
  demos: { new: number; last30Days: number; converted30Days: number };
  revenue: { mrrPkr: number; unpricedMonthly: number; months: { month: string; paidPkr: number; newAccounts: number }[] };
  expiringSoon: Account[];
  recentDemos: { id: string; name: string; shop: string | null; phone: string; city: string | null; status: DemoStatus; created_at: number }[];
  activity: AuditEntry[];
}

/** A plain sentence from the server, safe to show as it is. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let onSignedOut: () => void = () => {};
export function setSignedOutHandler(fn: () => void) {
  onSignedOut = fn;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/v1/manage${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'offline', 'Cannot reach the server. Check your internet and try again.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
  if (!res.ok) {
    // A session that ended (or never was) sends the person back to sign in. Sign-in itself answers 401 for a wrong password.
    if (res.status === 401 && data?.error === 'not_signed_in') onSignedOut();
    throw new ApiError(res.status, data?.error ?? 'error', data?.message ?? 'Something went wrong. Try again.');
  }
  return data as T;
}

const get = <T,>(path: string) => request<T>('GET', path);
const post = <T,>(path: string, body?: unknown) => request<T>('POST', path, body ?? {});
const patch = <T,>(path: string, body: unknown) => request<T>('PATCH', path, body);

export interface AccountInput {
  name?: string;
  ownerName?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  plan?: string;
  notes?: string | null;
  licenseValidUntil?: string;
  graceDays?: number;
  status?: 'active' | 'suspended';
  suspendedReason?: string | null;
}

export interface AccountDetail {
  dealer: Account;
  devices: Device[];
  payments: Payment[];
  openCodes: number;
  plan: Plan | null;
}

/** One slice of the Munshi figures (a language, a screen, a role, a model, a day). */
export interface MunshiGroup {
  key: string;
  commands: number;
  failed: number;
  /** Share of spoken lines that stood as spoken once the invoice was saved; null until some were saved. */
  keptPct: number | null;
  costMicro: number;
}

export interface MunshiSummary {
  days: number;
  since: number;
  commands: number;
  failed: number;
  answeredByAi: number;
  answeredByLocal: number;
  outcomes: { added: number; cancelled: number; needsNet: number; settled: number; notReported: number };
  undone: number;
  lines: { kept: number; changed: number; removed: number; keptPct: number | null };
  latencyMs: { p50: number | null; p95: number | null };
  tokens: { input: number; output: number };
  costMicro: number;
  costPerCommandMicro: number | null;
  speech: { clips: number; failed: number; audioSeconds: number };
  failures: Record<string, number>;
  byDay: { day: string; commands: number; failed: number; keptPct: number | null; costMicro: number }[];
  byLanguage: MunshiGroup[];
  bySurface: MunshiGroup[];
  byRole: MunshiGroup[];
  byModel: MunshiGroup[];
  truncated: boolean;
}

export type MunshiView = 'all' | 'failed' | 'edited' | 'cancelled';

export interface MunshiEvent {
  id: string;
  utterance_id: string | null;
  created_at: number;
  kind: 'parse' | 'transcribe' | 'local' | 'ask';
  tier: 'ai' | 'whisper_cloud' | 'local';
  model: string | null;
  surface: string | null;
  channel: string | null;
  language: string | null;
  role: string | null;
  status: 'ok' | 'failed' | 'off';
  failure: string | null;
  latency_ms: number | null;
  audio_ms: number | null;
  cost_micro: number | null;
  lines_total: number | null;
  lines_sure: number | null;
  answered_by: 'ai' | 'local' | null;
  outcome: 'added' | 'cancelled' | 'needs_net' | 'settled' | null;
  lines_kept: number | null;
  lines_changed: number | null;
  lines_removed: number | null;
  undone: number | null;
  transcript: string | null;
  proposed: string | null;
  final: string | null;
  dealer_name: string;
}

export interface MunshiShop {
  id: string;
  name: string;
  shareText: boolean;
  munshiOn: boolean;
  commands: number;
  failed: number;
  keptPct: number | null;
  costMicro: number;
  lastAt: number | null;
}

/** A scored test-set run uploaded by the eval runner in the Munshi Agent repo. Scores are 0 to 1. */
export interface EvalRun {
  id: string;
  createdAt: number;
  label: string;
  kind: 'nlu' | 'speech';
  language: string | null;
  setName: string;
  setSize: number;
  metrics: Record<string, number>;
  notes: string | null;
}

export type MasterStatus = 'active' | 'hidden';

/** A product in the master list: names only. No price or stock is ever kept for it. */
export interface MasterProduct {
  id: string;
  name: string;
  name_ur: string | null;
  /** The words people say for it (voice names). */
  aliases: string[];
  status: MasterStatus;
  company_id: string | null;
  company_name: string | null;
  company_name_ur: string | null;
  /** The shop's id, or "admin" when it was added here. */
  created_by: string;
  created_at: number;
  updated_at: number;
  /** How many shops have it. */
  shops: number;
}

export interface MasterCompany {
  id: string;
  name: string;
  name_ur: string | null;
  status: MasterStatus;
  created_by: string;
  created_at: number;
  updated_at: number;
  shops: number;
  products: number;
}

export interface MasterQuery {
  q: string;
  status: MasterStatus | '';
  page: number;
}

export interface MasterInput {
  name?: string;
  nameUr?: string | null;
  status?: MasterStatus;
  aliases?: string[];
  companyId?: string | null;
}

export type BulkStatus = 'new' | 'existing' | 'similar' | 'repeat' | 'invalid';

export interface BulkItem {
  row: number;
  name: string;
  nameUr: string | null;
  company: string | null;
  companyUr: string | null;
  status: BulkStatus;
  matchedWith?: string;
  reason?: string;
}

export interface BulkPreview {
  kind: 'products' | 'companies';
  items: BulkItem[];
  counts: Record<BulkStatus, number>;
}

const masterQuery = ({ q, status, page }: MasterQuery) => {
  const p = new URLSearchParams();
  if (q) p.set('q', q);
  if (status) p.set('status', status);
  if (page > 1) p.set('page', String(page));
  const text = p.toString();
  return text ? `?${text}` : '';
};

export const api = {
  login: (email: string, password: string, code?: string) => post<{ admin: Admin }>('/auth/login', code ? { email, password, code } : { email, password }),
  totpStart: () => post<{ secret: string; uri: string }>('/auth/totp/start'),
  totpConfirm: (code: string) => post<{ ok: true }>('/auth/totp/confirm', { code }),
  totpDisable: (password: string, code: string) => post<{ ok: true }>('/auth/totp/disable', { password, code }),
  logout: () => post<{ ok: true }>('/auth/logout'),
  me: () => get<{ admin: Admin }>('/auth/me'),
  changePassword: (current: string, next: string) => post<{ ok: true }>('/auth/password', { current, next }),

  overview: () => get<Overview>('/overview'),

  accounts: (q = '') =>
    get<{ dealers: Account[]; counts: { all: number; active: number; suspended: number; expiring: number; readOnly: number; trial: number } }>(
      `/dealers${q ? `?q=${encodeURIComponent(q)}` : ''}`,
    ),
  account: (id: string) => get<AccountDetail>(`/dealers/${id}`),
  accountStats: (id: string) => get<AccountStats>(`/dealers/${id}/stats`),
  /** A one-time code that opens the shop in the web app to look at it. Panel owners only; the reason goes in the audit log. */
  supportView: (id: string, reason: string) => post<{ code: string; codeExpiresAt: number }>(`/dealers/${id}/support-view`, { reason }),
  createAccount: (input: AccountInput) => post<AccountDetail>('/dealers', input),
  updateAccount: (id: string, input: AccountInput) => patch<AccountDetail>(`/dealers/${id}`, input),
  issueCode: (id: string, days: number) => post<{ code: string; expiresAt: number }>(`/dealers/${id}/activation-codes`, { days }),
  recordPayment: (id: string, input: { amountPkr: number; kind: string; method: string; paidOn?: string; reference?: string; note?: string; extendLicenseTo?: string }) =>
    post<AccountDetail>(`/dealers/${id}/payments`, input),
  removeDevice: (id: string) => post<{ ok: true }>(`/devices/${id}/revoke`),

  demos: (status = '') => get<{ requests: DemoRequest[]; counts: Record<string, number> }>(`/demo-requests${status ? `?status=${status}` : ''}`),
  updateDemo: (id: string, input: { status?: DemoStatus; notes?: string }) => patch<{ ok: true }>(`/demo-requests/${id}`, input),
  convertDemo: (id: string) => post<{ dealerId: string }>(`/demo-requests/${id}/convert`),

  plans: () => get<{ plans: Plan[] }>('/plans'),
  updatePlan: (id: string, input: { licenseFeePkr?: number | null; monthlyPricePkr?: number | null; enabled?: boolean }) => patch<{ plans: Plan[] }>(`/plans/${id}`, input),

  staff: () => get<{ staff: Staff[] }>('/staff'),
  createStaff: (input: { email: string; name: string; password: string; role?: Role }) => post<{ id: string }>('/staff', input),
  updateStaff: (id: string, input: { active?: boolean; role?: Role; password?: string; resetTotp?: boolean }) => patch<{ ok: true }>(`/staff/${id}`, input),

  audit: () => get<{ entries: AuditEntry[] }>('/audit?limit=100'),

  munshiSummary: (days: number) => get<MunshiSummary>(`/munshi/summary?days=${days}`),
  munshiEvents: (view: MunshiView, before?: number) => get<{ events: MunshiEvent[] }>(`/munshi/events?view=${view}&limit=50${before ? `&before=${before}` : ''}`),
  munshiShops: (days: number) => get<{ shops: MunshiShop[] }>(`/munshi/shops?days=${days}`),
  setMunshiText: (dealerId: string, shareText: boolean) => patch<{ ok: true }>(`/munshi/shops/${dealerId}`, { shareText }),
  setMunshiShop: (dealerId: string, munshiOn: boolean) => patch<{ ok: true }>(`/munshi/shops/${dealerId}`, { munshiOn }),
  munshiSwitch: () => get<{ on: boolean }>('/munshi/switch'),
  setMunshiSwitch: (on: boolean) => patch<{ ok: true; on: boolean }>('/munshi/switch', { on }),
  masterProducts: (query: MasterQuery) => get<{ total: number; page: number; pageSize: number; products: MasterProduct[] }>(`/master/products${masterQuery(query)}`),
  masterCompanies: (query: MasterQuery) => get<{ total: number; page: number; pageSize: number; companies: MasterCompany[] }>(`/master/companies${masterQuery(query)}`),
  addMasterProduct: (input: MasterInput) => post<{ id: string }>('/master/products', input),
  editMasterProduct: (id: string, input: MasterInput) => patch<{ ok: true }>(`/master/products/${id}`, input),
  addMasterCompany: (input: MasterInput) => post<{ id: string }>('/master/companies', input),
  editMasterCompany: (id: string, input: MasterInput) => patch<{ ok: true }>(`/master/companies/${id}`, input),
  bulkPreview: (kind: 'products' | 'companies', csv: string) => post<BulkPreview>('/master/bulk/preview', { kind, csv }),
  bulkCommit: (kind: 'products' | 'companies', items: Pick<BulkItem, 'name' | 'nameUr' | 'company' | 'companyUr'>[]) => post<{ added: number; addedCompanies: number; skipped: number }>('/master/bulk/commit', { kind, items }),
  munshiEvalRuns: () => get<{ runs: EvalRun[] }>('/munshi/eval-runs?limit=100'),

  feedback: (query: FeedbackQuery) => get<{ total: number; page: number; pageSize: number; counts: Record<FeedbackStatus | 'all', number>; feedback: FeedbackItem[] }>(`/feedback${feedbackQuery(query)}`),
  updateFeedback: (id: string, input: { status?: FeedbackStatus; notes?: string }) => patch<{ ok: true }>(`/feedback/${id}`, input),
  /** A picture or voice note a shop sent. It needs the sign-in cookie, so it is fetched here and shown from a local address. */
  feedbackFile: async (id: string, name: string): Promise<Blob> => {
    let res: Response;
    try {
      res = await fetch(`${BASE}/v1/manage/feedback/${encodeURIComponent(id)}/file/${encodeURIComponent(name)}`, { credentials: 'include' });
    } catch {
      throw new ApiError(0, 'offline', 'Cannot reach the server. Check your internet and try again.');
    }
    if (!res.ok) throw new ApiError(res.status, 'error', 'That file could not be opened.');
    return res.blob();
  },
};

export type FeedbackKind = 'bug' | 'issue' | 'change';
export type FeedbackStatus = 'new' | 'seen' | 'working' | 'done' | 'declined';

export interface FeedbackItem {
  id: string;
  dealerId: string;
  dealerName: string;
  created_at: number;
  updated_at: number;
  kind: FeedbackKind;
  message: string | null;
  user_name: string | null;
  role: string | null;
  screen: string | null;
  surface: string | null;
  language: string | null;
  app_version: string | null;
  audio_ms: number | null;
  files: { name: string; type: string }[];
  status: FeedbackStatus;
  notes: string | null;
}

export interface FeedbackQuery {
  q: string;
  status: FeedbackStatus | '';
  kind: FeedbackKind | '';
  page: number;
}

function feedbackQuery(q: FeedbackQuery): string {
  const params = new URLSearchParams();
  if (q.q) params.set('q', q.q);
  if (q.status) params.set('status', q.status);
  if (q.kind) params.set('kind', q.kind);
  if (q.page > 1) params.set('page', String(q.page));
  const text = params.toString();
  return text ? `?${text}` : '';
}
