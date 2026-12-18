import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Banknote,
  Bell,
  Calendar,
  Check,
  Clock,
  Copy,
  FileText,
  Hash,
  History,
  IndianRupee,
  Landmark,
  Plus,
  Search,
  Settings,
  Share2,
  Smartphone,
  StickyNote,
  UserRound,
  Wallet,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useMonthlyOwnerKpis } from "@/hooks/usePropertyOwnerQueries";
import { formatDate } from "@/mobile/utils/formatters";
import { usePropertySummary } from "@/mobile/hooks/usePropertySummary";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { formatINR } from "@/mobile/utils/formatters";
import { MobileAppHeader } from "@/mobile/components/ui/MobileHeaders";
import { PageScaffold } from "@/mobile/components/ui/PageScaffold";
import {
  ActiveFilterPills,
  Avatar,
  BottomSheet,
  FilterButton,
  FilterChips,
  IconTile,
  MobileCard,
  MoneyText,
  OutlineButton,
  PrimaryButton,
  SectionHeader,
  StatusChip,
  SwipeTabs,
  type StatusChipTone,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState } from "@/mobile/components/ui/MascotStates";
import { toast } from "@/components/ui/use-toast";

export type RentMobileSubTab = "recent" | "register" | "dues" | "review" | "history";

export function MobileRentHeaderSection({
  collectedToday,
  monthlyRevenue,
  activeSubTab,
  onChangeSubTab,
  reviewCount,
  duesCount,
  onReceiveClick,
  onBillingRulesClick,
  transactions = [],
}: {
  collectedToday: number;
  monthlyRevenue: number;
  activeSubTab: RentMobileSubTab;
  onChangeSubTab: (t: RentMobileSubTab) => void;
  reviewCount: number;
  duesCount: number;
  onReceiveClick: () => void;
  onSendRemindersClick?: () => void;
  onBillingRulesClick?: () => void;
  transactions?: Array<{
    id: string;
    tenantName?: string;
    roomNumber?: string;
    amountPaid?: number | string;
    paymentMethod?: string;
    paymentDate?: string;
    paidAt?: string;
    createdAt?: string;
    status?: string;
    utrNumber?: string;
    reference?: string;
    receiptNumber?: string;
    notes?: string | Record<string, any> | null;
    collectedBy?: string;
  }>;
  onOpenLegacySection?: () => void;
}) {
  const navigate = useNavigate();
  const { selectedPgId } = useApp();
  const now = new Date();
  const kpisQuery = useMonthlyOwnerKpis(selectedPgId, now.getMonth() + 1, now.getFullYear());
  const { summary, refetchAll } = usePropertySummary(selectedPgId);
  const { isOffline, lastUpdated } = useNetworkStatus();

  const kpiCollected = Number(
    kpisQuery.data?.headlineNumbers?.collected?.value ?? (monthlyRevenue || summary.collectedThisMonth || 0),
  );
  const kpiPending = Number(kpisQuery.data?.headlineNumbers?.pendingThisMonth?.value ?? 0);
  const kpiExpected = Math.max(0, kpiCollected + kpiPending);
  const kpiProgressPct = kpiExpected > 0 ? Math.min(100, Math.round((kpiCollected / kpiExpected) * 100)) : 0;

  const [search, setSearch] = useState("");
  const [copiedUtr, setCopiedUtr] = useState(false);
  const [methodFilter, setMethodFilter] = useState<"all" | "Cash" | "UPI" | "Bank Transfer">("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftMethod, setDraftMethod] = useState<"all" | "Cash" | "UPI" | "Bank Transfer">("all");
  const [selectedTx, setSelectedTx] = useState<(typeof transactions)[number] | null>(null);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (methodFilter !== "all") {
          const m = String(tx.paymentMethod ?? "").toLowerCase();
          if (methodFilter === "Cash" && !m.includes("cash")) return false;
          if (methodFilter === "UPI" && !m.includes("upi")) return false;
          if (methodFilter === "Bank Transfer" && !m.includes("bank")) return false;
        }
        if (!q) return true;
        return (
          String(tx.tenantName ?? "").toLowerCase().includes(q) ||
          String(tx.roomNumber ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ta = new Date(a.paidAt || a.paymentDate || a.createdAt || 0).getTime();
        const tb = new Date(b.paidAt || b.paymentDate || b.createdAt || 0).getTime();
        return tb - ta;
      });
  }, [transactions, search, methodFilter]);

  const dayGroupedTx = useMemo(() => {
    const groups: Array<{
      dateKey: string;
      label: string;
      total: number;
      items: typeof filteredTx;
    }> = [];
    const byKey = new Map<string, (typeof groups)[number]>();
    const today = new Date();
    const todayKey = today.toISOString().split("T")[0];
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayKey = yesterday.toISOString().split("T")[0];

    for (const tx of filteredTx.slice(0, 50)) {
      const raw = tx.paidAt || tx.paymentDate || tx.createdAt;
      const d = raw ? new Date(raw) : null;
      const valid = d && !Number.isNaN(d.getTime());
      const dateKey = valid ? d.toISOString().split("T")[0] : "unknown";
      let label = "Other";
      if (dateKey === todayKey) label = "Today";
      else if (dateKey === yesterdayKey) label = "Yesterday";
      else if (valid) {
        label = formatDate(d);
      }
      let grp = byKey.get(dateKey);
      if (!grp) {
        grp = { dateKey, label, total: 0, items: [] };
        byKey.set(dateKey, grp);
        groups.push(grp);
      }
      grp.items.push(tx);
      grp.total += Number(tx.amountPaid ?? 0) || 0;
    }
    return groups;
  }, [filteredTx]);

  const guardOnline = (label: string, fn: () => void) => {
    if (isOffline) {
      toast({ title: "You're offline", description: `Connect to the internet to ${label}.` });
      return;
    }
    fn();
  };

  const primaryTabs: Array<{ id: "recent" | "register" | "dues" | "review"; label: string; badge?: number }> = [
    { id: "recent", label: "Recent" },
    { id: "register", label: "Register" },
    { id: "dues", label: "Dues", badge: duesCount },
    { id: "review", label: "Review", badge: reviewCount },
  ];

  return (
    <div className="md:hidden">
      <PageScaffold
        isOffline={isOffline}
        lastUpdated={lastUpdated}
        onRefresh={refetchAll}
        className="pb-3"
        header={
          <MobileAppHeader
            title="Rent"
            rightActions={
              onBillingRulesClick ? (
                <button
                  type="button"
                  onClick={onBillingRulesClick}
                  aria-label="Billing rules"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                </button>
              ) : undefined
            }
          />
        }
      >
        <div className="px-4 pt-4 space-y-4">
          {/* Teal Hero Collection Summary Card (same source of truth as Finance / KPIs) */}
          <div className="ms-header-gradient rounded-[20px] p-5 text-white shadow-lg space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[12px] text-white/80 font-medium">Rent collected</div>
                <div className="text-[30px] font-bold leading-tight tabular-nums mt-0.5">
                  {formatINR(kpiCollected)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[12px] text-white/80 font-medium">Expected</div>
                <div className="text-[18px] font-semibold tabular-nums mt-1">
                  {formatINR(kpiExpected)}
                </div>
              </div>
            </div>

            {kpiExpected > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-300"
                    style={{ width: `${kpiProgressPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-white/80 tabular-nums">
                  <span>{kpiProgressPct}% collected</span>
                  <span>Pending {formatINR(kpiPending)}</span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-white/15 flex flex-nowrap items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeSubTab("review")}
                className="inline-flex flex-1 items-center justify-center gap-1.5 px-3 h-10 min-h-[44px] rounded-2xl bg-white/15 border border-white/25 text-white text-[13px] font-semibold whitespace-nowrap active:scale-95 transition-transform cursor-pointer"
              >
                <span>Review</span>
                {reviewCount > 0 && (
                  <span className="rounded-full bg-white text-[var(--ms-brand-800)] px-1.5 py-0.2 text-[11px] font-bold shrink-0">
                    {reviewCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => guardOnline("record a payment", onReceiveClick)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 px-3 h-10 min-h-[44px] rounded-2xl bg-white text-[var(--ms-brand-800)] text-[14px] font-semibold whitespace-nowrap shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Receive</span>
              </button>
            </div>
          </div>

          {/* Two Action Cards: Send Reminders (dedicated flow) & Payment History */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => guardOnline("send reminders", () => navigate("/rent-payments/reminders"))}
              className="ms-tile p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <IconTile icon={<Bell className="h-5 w-5" />} tone="amber" size="md" />
              <span className="text-[14px] font-semibold text-[var(--ms-ink)]">Send Reminders</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSubTab("history")}
              className="ms-tile p-4 text-left flex flex-col gap-3 active:scale-[0.98] transition-transform cursor-pointer"
            >
              <IconTile icon={<History className="h-5 w-5" />} tone="indigo" size="md" />
              <span className="text-[14px] font-semibold text-[var(--ms-ink)]">Payment History</span>
            </button>
          </div>

          {/* R5: Shared SwipeTabs (Recent / Register / Dues / Review) */}
          <SwipeTabs
            tabs={primaryTabs}
            value={activeSubTab === "history" ? ("recent" as const) : activeSubTab}
            onChange={(id) => onChangeSubTab(id)}
          >
            {/* Recent Transactions Sub-Tab */}
            {activeSubTab === "recent" && (
              <section className="space-y-3">
                {reviewCount > 0 && (
                  <div className="ms-tile flex items-center justify-between gap-3 border border-amber-200 bg-amber-50/70 p-3.5">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-amber-950">
                        Awaiting verification ({reviewCount})
                      </p>
                      <p className="text-[11px] text-amber-800 truncate">
                        Manual UTR proofs need your approval
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeSubTab("review")}
                      className="shrink-0 rounded-xl bg-[#008080] px-3 py-1.5 text-xs font-semibold text-white active:scale-95 transition-transform cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                )}
                <SectionHeader title="Collected this month" />
                <div className="flex items-center gap-2">
                  <div className="flex-1 ms-tile h-11 px-3.5 flex items-center gap-2.5">
                    <Search className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search tenant or room..."
                      className="w-full bg-transparent text-[13px] text-[var(--ms-ink)] placeholder:text-[var(--ms-placeholder)] focus:outline-none"
                    />
                  </div>
                  <FilterButton
                    activeCount={methodFilter !== "all" ? 1 : 0}
                    onClick={() => {
                      setDraftMethod(methodFilter);
                      setFilterOpen(true);
                    }}
                  />
                </div>

                <ActiveFilterPills
                  pills={
                    methodFilter !== "all"
                      ? [
                          {
                            id: "method",
                            label: methodFilter,
                            onRemove: () => setMethodFilter("all"),
                          },
                        ]
                      : []
                  }
                />

                {dayGroupedTx.length === 0 ? (
                  <MobileCard>
                    <MascotEmptyState
                      variant="empty"
                      size="md"
                      title="No transactions found"
                      message="Your recent payments will appear here"
                    />
                  </MobileCard>
                ) : (
                  <div className="space-y-4">
                    {dayGroupedTx.map((group) => (
                      <div key={group.dateKey} className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[12px] font-bold uppercase tracking-wide text-[var(--ms-ink-2)]">
                            {group.label} · {group.items.length} {group.items.length === 1 ? "payment" : "payments"}
                          </span>
                          <span className="text-[12px] font-bold text-[var(--ms-success)] tabular-nums">
                            {formatINR(group.total)}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {group.items.map((tx) => {
                            const dtRaw = tx.paidAt || tx.paymentDate || tx.createdAt;
                            const timeStr = dtRaw
                              ? new Date(dtRaw).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
                              : "—";
                            return (
                              <MobileCard
                                key={tx.id}
                                onClick={() => setSelectedTx(tx)}
                                className="p-3.5 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <Avatar name={tx.tenantName || "Resident"} size={40} />
                                  <div className="min-w-0">
                                    <div className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
                                      {tx.tenantName || "Resident"}
                                    </div>
                                    <div className="text-[12px] text-[var(--ms-ink-3)] mt-0.5 truncate">
                                      {tx.roomNumber ? `Room ${tx.roomNumber} · ` : ""}{timeStr}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <MoneyText amount={tx.amountPaid} className="text-[15px] font-semibold text-[var(--ms-success)]" />
                                  <div className="flex items-center justify-end gap-1 mt-1">
                                    <StatusChip label={tx.paymentMethod || "Paid"} tone="info" />
                                    <StatusChip label={tx.status || "Paid"} tone="success" />
                                  </div>
                                </div>
                              </MobileCard>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </SwipeTabs>
        </div>
      </PageScaffold>

      {/* R6: Filter Transactions BottomSheet */}
      <BottomSheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter Transactions">
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-[var(--ms-ink-2)]">Payment Mode</div>
            <FilterChips
              items={[
                { id: "all", label: "All" },
                { id: "Cash", label: "Cash" },
                { id: "UPI", label: "UPI" },
                { id: "Bank Transfer", label: "Bank Transfer" },
              ]}
              value={draftMethod}
              onChange={(v) => setDraftMethod(v as typeof draftMethod)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <OutlineButton
              onClick={() => {
                setDraftMethod("all");
                setMethodFilter("all");
                setFilterOpen(false);
              }}
            >
              Reset
            </OutlineButton>
            <PrimaryButton
              onClick={() => {
                setMethodFilter(draftMethod);
                setFilterOpen(false);
              }}
            >
              Apply
            </PrimaryButton>
          </div>
        </div>
      </BottomSheet>

      {/* Transaction Detail Sheet */}
      <BottomSheet open={Boolean(selectedTx)} onClose={() => setSelectedTx(null)} title="Transaction Details">
        {selectedTx && (
          <TransactionDetailsBody
            tx={selectedTx}
            copiedUtr={copiedUtr}
            onCopyUtr={(val) => {
              navigator.clipboard?.writeText(val);
              setCopiedUtr(true);
              setTimeout(() => setCopiedUtr(false), 1800);
            }}
            onViewRegister={() => {
              setSelectedTx(null);
              onChangeSubTab("register");
            }}
          />
        )}
      </BottomSheet>
    </div>
  );
}

type RentSheetTx = {
  tenantName?: string;
  roomNumber?: string;
  amountPaid?: number | string;
  paymentMethod?: string;
  paymentDate?: string;
  paidAt?: string;
  createdAt?: string;
  status?: string;
  utrNumber?: string;
  reference?: string;
  receiptNumber?: string;
  notes?: string | Record<string, unknown> | null;
  collectedBy?: string;
};

function paymentKey(raw?: string | null) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function humanizeKey(key: string) {
  return key
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const MODE_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank: "Bank",
  bank_transfer: "Bank transfer",
  neft: "NEFT",
  imps: "IMPS",
  rtgs: "RTGS",
  card: "Card",
  credit_card: "Card",
  debit_card: "Card",
  cheque: "Cheque",
  check: "Cheque",
  razorpay: "Razorpay",
  easebuzz: "Easebuzz",
  online: "Online",
  gateway: "Online",
};

function modeGlyph(key: string, className: string) {
  if (key.includes("cash")) return <Banknote className={className} />;
  if (key.includes("upi")) return <Smartphone className={className} />;
  if (key.includes("bank") || key === "neft" || key === "imps" || key === "rtgs") {
    return <Landmark className={className} />;
  }
  if (key.includes("cheque") || key === "check") return <FileText className={className} />;
  return <Wallet className={className} />;
}

function modePresentation(raw?: string | null) {
  const key = paymentKey(raw);
  if (!key) {
    return {
      label: "Not set",
      tone: "neutral" as StatusChipTone,
      icon: <Wallet className="h-3.5 w-3.5" />,
    };
  }
  let tone: StatusChipTone = "info";
  if (key.includes("cash")) tone = "success";
  else if (key.includes("upi") || key.includes("card")) tone = "info";
  else if (key.includes("bank") || key === "neft" || key === "imps" || key === "rtgs") tone = "review";
  else if (key.includes("cheque") || key === "check") tone = "pending";
  return {
    label: MODE_LABELS[key] || humanizeKey(key),
    tone,
    icon: modeGlyph(key, "h-3.5 w-3.5"),
  };
}

const STATUS_LABELS: Record<string, string> = {
  paid: "Paid",
  partial: "Partial",
  pending: "Pending",
  pending_invoice: "Pending invoice",
  overdue: "Overdue",
  verification_pending: "Needs review",
  failed: "Failed",
  rejected: "Rejected",
  success: "Paid",
  completed: "Paid",
  settled: "Paid",
  cancelled: "Cancelled",
  canceled: "Cancelled",
};

function statusGlyph(tone: StatusChipTone, className: string) {
  if (tone === "success") return <Check className={className} />;
  if (tone === "error") return <AlertCircle className={className} />;
  return <Clock className={className} />;
}

function statusPresentation(raw?: string | null) {
  const key = paymentKey(raw) || "paid";
  let tone: StatusChipTone = "neutral";
  if (["paid", "success", "completed", "settled"].includes(key)) tone = "success";
  else if (key === "overdue" || key === "failed" || key === "rejected" || key === "cancelled" || key === "canceled") {
    tone = "error";
  } else if (key.includes("verif")) tone = "review";
  else if (key === "partial" || key.includes("pending")) tone = "pending";
  return {
    label: STATUS_LABELS[key] || humanizeKey(key),
    tone,
    icon: statusGlyph(tone, "h-3.5 w-3.5"),
  };
}

function txWhen(tx: Pick<RentSheetTx, "paymentDate" | "paidAt" | "createdAt">) {
  const raw = tx.paymentDate || tx.paidAt || tx.createdAt;
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function txNotesText(notes: RentSheetTx["notes"]) {
  if (!notes) return "";
  if (typeof notes === "string") return notes.trim();
  const inner = notes.notes;
  if (typeof inner === "string" && inner.trim()) return inner.trim();
  try {
    const text = JSON.stringify(notes);
    return text === "{}" ? "" : text;
  } catch {
    return "";
  }
}

function TxDetailRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-3.5 py-3">
      <IconTile icon={icon} tone="teal" size="sm" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium text-[var(--ms-ink-3)]">{label}</div>
        <div className="mt-1 text-[13px] font-semibold text-[var(--ms-ink)] break-words">{children}</div>
      </div>
    </div>
  );
}

function TransactionDetailsBody({
  tx,
  copiedUtr,
  onCopyUtr,
  onViewRegister,
}: {
  tx: RentSheetTx;
  copiedUtr: boolean;
  onCopyUtr: (value: string) => void;
  onViewRegister: () => void;
}) {
  const mode = modePresentation(tx.paymentMethod);
  const status = statusPresentation(tx.status);
  const notes = txNotesText(tx.notes);
  const utr = String(tx.utrNumber || tx.reference || "");

  return (
    <div className="space-y-3 text-[13px]">
      <div className="overflow-hidden rounded-2xl border border-[var(--ms-brand-100)] bg-[var(--ms-brand-50)]">
        <div className="h-1.5 bg-[var(--ms-brand-600)]" />
        <div className="px-4 pb-4 pt-3.5 text-center">
          <span className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--ms-brand-100)] bg-[var(--ms-card)] text-[var(--ms-brand-text)]">
            <IndianRupee className="h-5 w-5" />
          </span>
          <div className="truncate text-[13px] font-semibold text-[var(--ms-ink)]">
            {tx.tenantName || "Resident"}
            <span className="font-medium text-[var(--ms-ink-3)]"> · Room {tx.roomNumber || "—"}</span>
          </div>
          <div className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--ms-brand-text)]">
            Amount received
          </div>
          <MoneyText
            amount={tx.amountPaid}
            className="mt-0.5 block text-[32px] font-extrabold leading-none tracking-tight text-[var(--ms-brand-text)]"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[var(--ms-divider)] divide-y divide-[var(--ms-divider)]">
        <TxDetailRow icon={<Calendar className="h-4 w-4" />} label="Date & Time">
          {txWhen(tx)}
        </TxDetailRow>
        <TxDetailRow icon={modeGlyph(paymentKey(tx.paymentMethod), "h-4 w-4")} label="Mode">
          <StatusChip label={mode.label} tone={mode.tone} icon={mode.icon} />
        </TxDetailRow>
        <TxDetailRow icon={statusGlyph(status.tone, "h-4 w-4")} label="Status">
          <StatusChip label={status.label} tone={status.tone} icon={status.icon} />
        </TxDetailRow>
        <TxDetailRow icon={<FileText className="h-4 w-4" />} label="Receipt #">
          <span className={tx.receiptNumber ? "font-mono text-[12px]" : "text-[var(--ms-ink-3)]"}>
            {tx.receiptNumber || "—"}
          </span>
        </TxDetailRow>
        {tx.collectedBy && (
          <TxDetailRow icon={<UserRound className="h-4 w-4" />} label="Collected by">
            {tx.collectedBy}
          </TxDetailRow>
        )}
        {utr && (
          <TxDetailRow icon={<Hash className="h-4 w-4" />} label="UTR / Ref">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[12px] font-medium break-all">{utr}</span>
              <button
                type="button"
                onClick={() => onCopyUtr(utr)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--ms-brand-100)] bg-[var(--ms-brand-50)] px-2 py-1 text-[11px] font-semibold text-[var(--ms-brand-text)] shrink-0"
              >
                {copiedUtr ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedUtr ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </TxDetailRow>
        )}
      </div>

      {notes && (
        <div className="rounded-2xl border border-[var(--ms-brand-100)] bg-[var(--ms-brand-50)] px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ms-brand-text)]">
            <StickyNote className="h-3.5 w-3.5" />
            Notes
          </div>
          <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-[var(--ms-ink)]">{notes}</p>
        </div>
      )}

      <div className={tx.receiptNumber ? "grid grid-cols-2 gap-2" : "grid grid-cols-1"}>
        {tx.receiptNumber && (
          <OutlineButton
            type="button"
            className="w-full whitespace-nowrap px-2 text-[12px]"
            onClick={() => {
              const msg = `PG Ease Rent Receipt #${tx.receiptNumber}\nTenant: ${tx.tenantName || "Resident"}\nRoom: ${tx.roomNumber || "—"}\nAmount: ${formatINR(tx.amountPaid)}`;
              if (navigator.share) {
                navigator.share({ title: `Receipt #${tx.receiptNumber}`, text: msg }).catch(() => {});
              } else {
                navigator.clipboard?.writeText(msg);
              }
            }}
          >
            <Share2 className="h-3.5 w-3.5" />
            Share receipt
          </OutlineButton>
        )}
        <PrimaryButton type="button" className="w-full whitespace-nowrap px-2 text-[12px]" onClick={onViewRegister}>
          <FileText className="h-3.5 w-3.5" />
          View in Register
        </PrimaryButton>
      </div>
    </div>
  );
}
