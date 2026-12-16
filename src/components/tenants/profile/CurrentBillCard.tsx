import { ArrowUpRight, Receipt } from "lucide-react";
import { DatePill, StatusChip } from "@/mobile/components/ui/Primitives";
import { formatINR } from "@/mobile/utils/formatters";
import { formatDate } from "@/lib/formatters";

const STRINGS = {
  rentThisMonth: "Rent this month",
  due: "Due",
  paid: "Paid",
  partial: "Partial",
  overdue: "Overdue",
  stillDue: "Still due",
  paidLabel: "Paid",
  of: "of",
  total: "Total",
  viewAllDues: "View all dues",
  journey: "Journey",
  noDuesThisMonth: "No dues billed for this month yet",
  rent: "Rent",
  electricity: "Electricity",
  otherDues: "Other dues",
  arrears: "Arrears",
  deposit: "Security deposit",
};

interface CurrentBillCardProps {
  duesSummary: any;
  itemizedDues: any[];
  nextDueLabel: string;
  onViewAllDues: () => void;
  onOpenJourney: () => void;
}

export function CurrentBillCard({
  duesSummary,
  itemizedDues,
  nextDueLabel,
  onViewAllDues,
  onOpenJourney,
}: CurrentBillCardProps) {
  const now = new Date();
  const monthLabel = now.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  // Derive lines from current dues API
  const lines: Array<{ label: string; amount: number }> = [];
  let rentAmt = 0;
  let electricityAmt = 0;
  let otherAmt = 0;
  let arrearsAmt = 0;
  let hasOverdue = false;
  let firstDueDate: string | null = null;

  for (const d of itemizedDues || []) {
    const typeStr = String(d?.type || d?.dueType || "").toLowerCase();
    const amt = Number(d?.amount ?? d?.balance ?? d?.pendingAmount ?? 0);
    if (!firstDueDate && d?.dueDate) firstDueDate = d.dueDate;
    if (d?.isOverdue || Number(d?.daysOverdue || 0) > 0) hasOverdue = true;

    if (typeStr.includes("electric")) electricityAmt += amt;
    else if (typeStr.includes("arrear") || typeStr.includes("previous")) arrearsAmt += amt;
    else if (typeStr.includes("rent")) rentAmt += amt;
    else otherAmt += amt;
  }

  if (rentAmt > 0) lines.push({ label: STRINGS.rent, amount: rentAmt });
  if (electricityAmt > 0) lines.push({ label: STRINGS.electricity, amount: electricityAmt });
  if (otherAmt > 0) lines.push({ label: STRINGS.otherDues, amount: otherAmt });
  if (arrearsAmt > 0) lines.push({ label: STRINGS.arrears, amount: arrearsAmt });

  const currentRentDue = Number(duesSummary?.currentMonthRentDue ?? 0);
  const currentRentPaid = Number(duesSummary?.currentMonthRentPaid ?? 0);
  const totalDueOutstanding = Number(duesSummary?.grandTotalOutstanding ?? 0);
  const totalCollected = Number(duesSummary?.totalCollected ?? 0);

  // Use backend monthly figures if itemized array wasn't populated
  if (lines.length === 0 && (currentRentDue > 0 || currentRentPaid > 0)) {
    lines.push({ label: STRINGS.rent, amount: currentRentDue + currentRentPaid });
  }

  const billedThisMonth = Math.max(
    currentRentDue + currentRentPaid,
    lines.reduce((s, l) => s + l.amount, 0),
  );
  const paidThisMonth = currentRentPaid > 0 ? currentRentPaid : Math.min(totalCollected, billedThisMonth);
  const stillDue = currentRentDue > 0 ? currentRentDue : Math.max(0, totalDueOutstanding);
  const totalLine = lines.reduce((s, l) => s + l.amount, 0) || billedThisMonth;

  const isPaidState = stillDue <= 0 && (paidThisMonth > 0 || billedThisMonth > 0);
  const isPartial = stillDue > 0 && paidThisMonth > 0;

  const chip = isPaidState
    ? { label: STRINGS.paid, tone: "success" as const }
    : hasOverdue
      ? { label: STRINGS.overdue, tone: "error" as const }
      : isPartial
        ? { label: STRINGS.partial, tone: "pending" as const }
        : { label: STRINGS.due, tone: "pending" as const };

  const progressPct =
    billedThisMonth > 0
      ? Math.min(100, Math.max(0, Math.round((paidThisMonth / billedThisMonth) * 100)))
      : isPaidState
        ? 100
        : 0;

  const displayDueDate = firstDueDate
    ? formatDate(firstDueDate)
    : nextDueLabel && nextDueLabel !== "—"
      ? nextDueLabel
      : null;

  return (
    <div className="ms-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-9 w-9 rounded-xl bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)] flex items-center justify-center shrink-0">
            <Receipt className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
              {STRINGS.rentThisMonth} · {monthLabel}
            </h3>
            {displayDueDate && (
              <div className="mt-1">
                <DatePill
                  date={firstDueDate || displayDueDate}
                  labelPrefix={chip.label === "Overdue" ? "Overdue ·" : "Due"}
                  overdue={chip.label === "Overdue"}
                />
              </div>
            )}
          </div>
        </div>
        {(billedThisMonth > 0 || stillDue > 0) && (
          <StatusChip label={chip.label} tone={chip.tone} />
        )}
      </div>

      {billedThisMonth > 0 || stillDue > 0 ? (
        <>
          <div className="rounded-xl bg-[var(--ms-page)] p-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="text-[var(--ms-ink-2)] font-medium">
                {isPaidState
                  ? STRINGS.paid
                  : `${STRINGS.stillDue} ${formatINR(stillDue)}`}
              </span>
              <span className="text-[12px] text-[var(--ms-ink-3)] tabular-nums">
                {STRINGS.paidLabel} {formatINR(paidThisMonth)} {STRINGS.of}{" "}
                {formatINR(billedThisMonth || totalLine)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--ms-border)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--brand-600)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {lines.length > 0 && (
            <div className="divide-y divide-[var(--ms-divider)] text-[13px]">
              {lines.map((line) => (
                <div key={line.label} className="flex items-center justify-between py-2">
                  <span className="text-[var(--ms-ink-2)]">{line.label}</span>
                  <span className="font-semibold text-[var(--ms-ink)] tabular-nums">
                    {formatINR(line.amount)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2.5 font-bold text-[var(--ms-ink)]">
                <span>{STRINGS.total}</span>
                <span className="tabular-nums">{formatINR(totalLine)}</span>
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="text-[12.5px] text-[var(--ms-ink-3)] py-1">{STRINGS.noDuesThisMonth}</p>
      )}

      <div className="flex items-center justify-between pt-1 border-t border-[var(--ms-divider)] text-[12.5px] font-semibold">
        <button
          type="button"
          onClick={onViewAllDues}
          className="text-[var(--brand-700)] dark:text-[var(--brand-400)] hover:underline cursor-pointer"
        >
          {STRINGS.viewAllDues}
        </button>
        <button
          type="button"
          onClick={onOpenJourney}
          className="inline-flex items-center gap-1 text-[var(--ms-ink-2)] hover:text-[var(--ms-ink)] cursor-pointer"
        >
          {STRINGS.journey}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
