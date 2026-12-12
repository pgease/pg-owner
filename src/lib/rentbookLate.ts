/**
 * Rentbook late-status copy.
 * Itemized dues often set `isOverdue` without `daysOverdue`, which rendered
 * "Late by undefined days". Never interpolate a missing count.
 */

export type LateStatus = {
  isOverdue: boolean;
  days: number | null;
  label: string;
};

function finiteDayCount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return Math.max(0, Math.floor(n));
  }
  return null;
}

function isOverdueFlag(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    return v === "true" || v === "1" || v === "yes";
  }
  return false;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Calendar day for a due date. ISO dates use the date prefix, not UTC midnight. */
export function parseDueCalendarDay(value: unknown): Date | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === "—" || trimmed === "-") return null;

  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return new Date(year, month - 1, day);
  }

  const dmy = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
  if (dmy) {
    const month = MONTHS.indexOf(dmy[2].slice(0, 3).toLowerCase());
    const day = Number(dmy[1]);
    if (month < 0 || day < 1 || day > 31) return null;
    return new Date(Number(dmy[3]), month, day);
  }

  return null;
}

function calendarDaysPast(dueDate: unknown, today: Date): number | null {
  const due = parseDueCalendarDay(dueDate);
  if (!due) return null;
  const utcDue = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  const utcToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((utcToday - utcDue) / 86_400_000);
}

export function lateStatusForDue(
  input: {
    isOverdue?: unknown;
    daysOverdue?: unknown;
    dueDate?: unknown;
    fallbackDays?: unknown;
  },
  today: Date = new Date(),
): LateStatus {
  if (!isOverdueFlag(input.isOverdue)) {
    return { isOverdue: false, days: 0, label: "On schedule" };
  }

  const explicit = finiteDayCount(input.daysOverdue);
  const fromDate = calendarDaysPast(input.dueDate, today);
  const fallback = finiteDayCount(input.fallbackDays);

  const days =
    explicit != null && explicit > 0
      ? explicit
      : fromDate != null && fromDate > 0
        ? fromDate
        : fallback != null && fallback > 0
          ? fallback
          : explicit;

  if (days == null || days <= 0) {
    return { isOverdue: true, days: days ?? null, label: "Overdue" };
  }

  return {
    isOverdue: true,
    days,
    label: `Late by ${days} ${days === 1 ? "day" : "days"}`,
  };
}

/** Drop generated late/schedule lines so they are not shown twice, or as "undefined". */
export function rentbookDetailLine(subtitle: unknown): string {
  if (typeof subtitle !== "string") return "";
  const text = subtitle.trim();
  if (!text) return "";
  if (/undefined|NaN/i.test(text)) return "";
  if (/^late by\b/i.test(text)) return "";
  if (/^on schedule$/i.test(text)) return "";
  if (/^due on\b/i.test(text)) return "";
  return text;
}
