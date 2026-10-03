/** Number and time formatting. Indian digit grouping throughout (1,40,000). */

const grouped = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 12,34,567 */
export function formatSteps(value: number): string {
  return grouped.format(Math.round(value));
}

/** 987 → "987", 12 340 → "12.3k", 3 12 480 → "3.12L", 14 01 772 → "14.02L" */
export function compactSteps(value: number): string {
  const v = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (v < 1000) return `${sign}${Math.round(v)}`;
  if (v < 100_000) return `${sign}${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${sign}${(v / 100_000).toFixed(2)}L`;
}

/** 250 000 → "2.5 lakh", 1 000 000 → "10 lakh" */
export function lakhs(value: number): string {
  return `${(value / 100_000).toFixed(2).replace(/\.?0+$/, "")} lakh`;
}

/** ₹40,000 */
export function formatInr(value: number): string {
  return `₹${grouped.format(Math.round(value))}`;
}

export function formatKm(value: number): string {
  return value >= 100 ? grouped.format(Math.round(value)) : oneDecimal.format(value);
}

/** 95 → "1h 35m", 40 → "40m" */
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** "+3", "-2", "0" */
export function signed(value: number): string {
  return value > 0 ? `+${grouped.format(value)}` : grouped.format(value);
}

export function percent(fraction: number, digits = 0): string {
  return `${(fraction * 100).toFixed(digits)}%`;
}

/** "just now", "12m ago", "3h ago", "2d ago" relative to `nowMs`. */
export function timeAgo(iso: string | null, nowMs: number): string {
  if (!iso) return "never";
  const seconds = Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 1000));
  if (seconds < 90) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${grouped.format(count)} ${count === 1 ? one : many}`;
}
