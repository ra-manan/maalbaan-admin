import type { DemoStatus, License } from './api';

/** 12500 -> 12,500 */
export function count(n: number): string {
  return n.toLocaleString('en-US');
}

/**
 * What to say about one fee of an account. A plan whose price is 0 (Promotional) charges nothing, so nothing is due.
 * `paid` is the ready sentence when the fee is paid; `notYet` when it has not started.
 */
export function feeText(price: number | null | undefined, paid: string | null, notYet: string | null = null): { text: string; muted: boolean } {
  if (price === 0) return { text: 'No fee on this plan', muted: true };
  if (paid) return { text: paid, muted: false };
  if (notYet) return { text: notYet, muted: true };
  return price == null ? { text: 'Due, plan price not set', muted: true } : { text: `Due · ${pkr(price)}`, muted: false };
}

export function pkr(amount: number): string {
  return `PKR ${amount.toLocaleString('en-US')}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2026-10-28 -> 28 Oct 2026. Takes the text as it is, so the time zone cannot shift the day. */
export function dateText(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : iso;
}

/** 2026-10 -> Oct */
export function monthShort(ym: string): string {
  return MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym;
}

export function dayTime(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${h}:${min} ${d.getHours() < 12 ? 'am' : 'pm'}`;
}

/** "2 min ago", "Yesterday", "3 days ago"; older than a month falls back to the date. */
export function ago(ms: number | null, now = Date.now()): string {
  if (!ms) return 'Never';
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) {
    const h = Math.floor(s / 3600);
    return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  }
  const d = Math.floor(s / 86_400);
  if (d === 1) return 'Yesterday';
  if (d < 31) return `${d} days ago`;
  return new Date(ms).toISOString().slice(0, 10).replace(/^(\d{4})-(\d{2})-(\d{2})$/, (_, y, mo, da) => `${Number(da)} ${MONTHS[Number(mo) - 1]} ${y}`);
}

/** Millionths of a US dollar as dollars: 200 -> $0.0002, 4_250_000 -> $4.25. Null (an unpriced model) shows a dash. */
export function usd(micro: number | null): string {
  if (micro === null) return '—';
  const dollars = micro / 1_000_000;
  if (dollars === 0) return '$0';
  if (dollars >= 1) return `$${dollars.toFixed(2)}`;
  // Under a dollar: up to four places, but never fewer than two ($0.50, $0.025, $0.0125, $0.0002).
  return `$${dollars.toFixed(4).replace(/0{1,2}$/, '')}`;
}

/** 91.2 -> 91.2%, null -> a dash. */
export const percent = (value: number | null): string => (value === null ? '—' : `${value}%`);

/** 0.0831 -> 8.3%, for the 0 to 1 scores the eval runner uploads. */
export const ratio = (value: number | undefined): string => (value === undefined ? '—' : `${(Math.round(value * 1000) / 10).toString()}%`);

/** 840 -> 840 ms, 2300 -> 2.3 s. */
export function millis(ms: number | null): string {
  if (ms === null) return '—';
  return ms < 1000 ? `${ms} ms` : `${(Math.round(ms / 100) / 10).toString()} s`;
}

export type Tone = 'success' | 'warning' | 'danger' | 'neutral';

export function licenseBadge(l: License, trial = false, neverExpires = false): { text: string; tone: Tone } {
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
  switch (l.state) {
    case 'suspended':
      return { text: 'Suspended', tone: 'danger' };
    case 'expired':
      return { text: `Read-only · ended ${days(-l.daysLeft)} ago`, tone: 'danger' };
    case 'grace':
      return { text: `Grace period · ${days(l.graceLeft ?? 0)} left`, tone: 'warning' };
    case 'expiring':
      return { text: l.daysLeft === 0 ? 'Ends today' : `Expires in ${days(l.daysLeft)}`, tone: 'warning' };
    default:
      if (neverExpires) return { text: 'Active · never expires', tone: 'success' };
      return { text: `${trial ? 'Trial' : 'Active'} · ${days(l.daysLeft)}`, tone: 'success' };
  }
}

export const PLAN_NAMES: Record<string, string> = { trial: 'Trial', standard: 'Standard', pro: 'Pro', promo: 'Promotional' };
export const planName = (id: string) => PLAN_NAMES[id] ?? id;


export const DEMO_STATUS: Record<DemoStatus, { label: string; tone: Tone }> = {
  new: { label: 'New', tone: 'warning' },
  contacted: { label: 'Contacted', tone: 'neutral' },
  scheduled: { label: 'Demo booked', tone: 'neutral' },
  converted: { label: 'Account created', tone: 'success' },
  not_interested: { label: 'Not interested', tone: 'neutral' },
  spam: { label: 'Spam', tone: 'danger' },
};

export const PAYMENT_METHODS: Record<string, string> = { cash: 'Cash', bank: 'Bank transfer', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', other: 'Other' };

/** 0300 1234567 -> 923001234567, for wa.me links. */
export function whatsappDigits(phone: string): string {
  const d = phone.replace(/\D/g, '');
  return d.startsWith('0') ? `92${d.slice(1)}` : d;
}

/** 03001234567 -> 0300 1234567 */
export function phoneText(phone: string): string {
  return /^03\d{9}$/.test(phone) ? `${phone.slice(0, 4)} ${phone.slice(4)}` : phone;
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
}

const ACTIONS: Record<string, string> = {
  account_created: 'Added account',
  account_updated: 'Changed account',
  account_suspended: 'Suspended account',
  account_reactivated: 'Reactivated account',
  code_issued: 'Issued activation code',
  payment_recorded: 'Recorded payment',
  device_removed: 'Removed a computer',
  demo_updated: 'Updated demo request',
  demo_converted: 'Created trial account from demo request',
  plan_updated: 'Changed plan prices',
  staff_created: 'Added staff login',
  staff_updated: 'Changed staff login',
  password_changed: 'Changed own password',
  munshi_text_on: 'Switched on Munshi text for a shop',
  munshi_text_off: 'Switched off Munshi text for a shop',
  munshi_all_on: 'Switched Munshi on for everyone',
  munshi_all_off: 'Switched Munshi off for everyone',
  munshi_shop_on: 'Switched Munshi on for a shop',
  munshi_shop_off: 'Switched Munshi off for a shop',
  support_view_requested: 'Asked to open a shop as owner',
  support_view_opened: 'Opened a shop as owner (look only)',
};
export const actionText = (action: string) => ACTIONS[action] ?? action;

/** Adds whole months to a YYYY-MM-DD date, clamping to the last day (31 Jan + 1 month = 28 Feb). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const total = (m - 1) + months;
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

export const PAYMENT_KINDS: Record<string, string> = { license: 'Licence fee', monthly: 'Monthly fee', other: 'Other' };

/**
 * Where an account stands on its fees. The licence fee is paid once and covers the first month; the monthly fee
 * is due in every later calendar month (Pakistan time) until a monthly payment is recorded in that month.
 */
export function feeStatus(createdAt: number, payments: { kind: string; paid_on: string }[], today: string) {
  const licensePaidOn = payments.filter((p) => p.kind === 'license').map((p) => p.paid_on).sort().at(-1) ?? null;
  const thisMonth = today.slice(0, 7);
  const startedIn = new Date(createdAt + 5 * 3_600_000).toISOString().slice(0, 7);
  const monthlyPaid = payments.some((p) => p.kind === 'monthly' && p.paid_on.slice(0, 7) === thisMonth);
  return { licensePaidOn, monthlyPaid, monthlyStarted: thisMonth > startedIn };
}
