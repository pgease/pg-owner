export interface FormatINROptions {
  /** @deprecated Compact mode is disabled in PG Ease Owner UI; full Indian-grouped amounts are always shown. */
  compact?: boolean;
}

function toFiniteNumber(input: unknown): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) ? input : null;
  if (typeof input === "string") {
    const cleaned = input.replace(/[₹,\s]/g, "").trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Formats an amount in Indian Rupees (INR) using Intl.NumberFormat('en-IN').
 * - Always uses full Indian grouping: ₹5,00,16,920 | ₹12,500 | ₹0 | ₹50,016.90 (2 decimals only when paise exist)
 * - Safe for null, undefined, NaN, negative, and numeric strings.
 */
export function formatINR(amount: unknown, _options: FormatINROptions = {}): string {
  const num = toFiniteNumber(amount);
  if (num === null) return "₹0";

  const isNeg = num < 0;
  const abs = Math.abs(num);
  const sign = isNeg ? "-" : "";

  const hasPaise = Math.round(abs * 100) % 100 !== 0;
  return `${sign}${new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
  }).format(abs)}`;
}

/**
 * Formats a count using Indian grouping (e.g. 1,234). Safe for invalid inputs.
 */
export function formatCount(n: unknown): string {
  const num = toFiniteNumber(n);
  if (num === null) return "0";
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.round(num));
}

function parseDateSafe(input: unknown): Date | null {
  if (!input) return null;
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const dt = new Date(trimmed);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  if (typeof input === "number") {
    const dt = new Date(input);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  return null;
}

/**
 * Formats a date in IST as "16 Dec 2026". Returns "—" for invalid/missing dates.
 */
export function formatDate(input: unknown): string {
  const dt = parseDateSafe(input);
  if (!dt) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(dt);
}

/**
 * Formats a date range in IST: "01 Dec – 31 Dec 2026" (same year) or "28 Nov 2026 – 05 Jan 2027".
 */
export function formatDateRange(start: unknown, end: unknown): string {
  const a = parseDateSafe(start);
  const b = parseDateSafe(end);
  if (!a && !b) return "—";
  if (a && !b) return formatDate(a);
  if (!a && b) return formatDate(b);
  const yFmt = new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone: "Asia/Kolkata" });
  const sameYear = yFmt.format(a!) === yFmt.format(b!);
  if (sameYear) {
    const dmFmt = new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      timeZone: "Asia/Kolkata",
    });
    return `${dmFmt.format(a!)} – ${formatDate(b!)}`;
  }
  return `${formatDate(a!)} – ${formatDate(b!)}`;
}

/**
 * Formats month (1-12) and year as "December 2026".
 */
export function formatMonth(month: number, year: number): string {
  if (!Number.isFinite(month) || !Number.isFinite(year) || month < 1 || month > 12) return "—";
  const dt = new Date(Date.UTC(Math.round(year), Math.round(month) - 1, 15));
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(dt);
}

/**
 * Formats relative time for activity feeds ("just now", "2 h ago", "3 d ago", or "16 Dec 2026").
 */
export function relativeTime(input: unknown, now: Date = new Date()): string {
  const dt = parseDateSafe(input);
  if (!dt) return "—";
  const diffMs = now.getTime() - dt.getTime();
  if (diffMs < 0) return formatDate(dt);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  if (days <= 7) return `${days} d ago`;
  return formatDate(dt);
}
