import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  Search,
  Zap,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useApp } from "@/context/AppContext";
import {
  useRentCollectionDashboard,
  useRentReminderCandidates,
  useRentReminderEligibility,
} from "@/hooks/usePropertyOwnerQueries";
import {
  type BulkRentReminderResultItem,
  type RentDashboardTenantRow,
  type RentReminderBreakdownItem,
  type RentReminderEligibilityItem,
  sendBulkRentReminders,
  sendWhatsAppRentReminder,
} from "@/api/propertyOwner";
import { formatDate, formatINR, formatMonth } from "@/mobile/utils/formatters";
import {
  Avatar,
  BottomSheet,
  ConfirmDialog,
  DatePill,
  FilterChips,
  MobileCard,
  PrimaryButton,
  SkeletonCardList,
  StatusChip,
  StickyActionBar,
  type StatusChipTone,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState } from "@/mobile/components/ui/MascotStates";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { toast } from "@/components/ui/use-toast";
import { invalidateMoney } from "@/lib/queryInvalidation";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "eligible" | "ineligible";

interface ReminderRow {
  roomTenantId: string;
  tenantId?: string;
  name: string;
  room: string;
  amount: number;
  dueCount: number;
  breakdown: RentReminderBreakdownItem[];
  oldestDueDate: string | null;
  daysOverdue: number;
  eligible: boolean;
  reason: "NO_PHONE" | "SENT_24H" | "NO_DUES" | "MOVED_OUT" | null;
}

function reasonBadge(reason: ReminderRow["reason"]): { label: string; tone: StatusChipTone } | null {
  switch (reason) {
    case "NO_PHONE":
      return { label: "No mobile", tone: "pending" };
    case "SENT_24H":
      return { label: "Sent today", tone: "neutral" };
    case "NO_DUES":
      return { label: "No dues", tone: "success" };
    case "MOVED_OUT":
      return { label: "Moved out", tone: "neutral" };
    default:
      return null;
  }
}

export default function SendRemindersPage() {
  const queryClient = useQueryClient();
  const { properties, selectedPgId } = useApp();
  const now = useMemo(() => new Date(), []);
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const selectedPg = useMemo(
    () => (Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId) : undefined),
    [properties, selectedPgId],
  );

  const candidatesQuery = useRentReminderCandidates(selectedPgId, month, year);
  const rentQuery = useRentCollectionDashboard(selectedPgId, month, year);
  const eligibilityQuery = useRentReminderEligibility(selectedPgId, month, year);

  const [filter, setFilter] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewIdx, setPreviewIdx] = useState(0);
  const [detailRow, setDetailRow] = useState<ReminderRow | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [resultsById, setResultsById] = useState<Record<string, BulkRentReminderResultItem>>({});
  const [runSummary, setRunSummary] = useState<{
    sent: number;
    skipped: number;
    failed: number;
  } | null>(null);

  useEffect(() => {
    setSelectedIds(new Set());
    setResultsById({});
    setRunSummary(null);
    setPreviewIdx(0);
  }, [selectedPgId]);

  const eligibilityMap = useMemo(() => {
    const map = new Map<string, RentReminderEligibilityItem>();
    for (const item of eligibilityQuery.data ?? []) {
      map.set(item.roomTenantId, item);
    }
    return map;
  }, [eligibilityQuery.data]);

  const rows = useMemo<ReminderRow[]>(() => {
    const apiCandidates = candidatesQuery.data?.candidates;
    if (Array.isArray(apiCandidates)) {
      return apiCandidates.map((c) => ({
        roomTenantId: c.roomTenantId,
        tenantId: c.tenantId,
        name: c.tenantName || "Tenant",
        room: c.bedLabel ? `${c.roomNumber} · Bed ${c.bedLabel}` : c.roomNumber || "—",
        amount: Number(c.totalDue ?? 0),
        dueCount: Number(c.dueCount ?? 1),
        breakdown: Array.isArray(c.breakdown) ? c.breakdown : [],
        oldestDueDate: c.oldestDueDate ?? null,
        daysOverdue: Number(c.daysOverdue ?? 0),
        eligible: c.eligible,
        reason: c.reason,
      }));
    }

    const unpaidRaw: RentDashboardTenantRow[] = rentQuery.data?.unpaidTenants ?? [];
    return unpaidRaw
      .map((r): ReminderRow | null => {
        const roomTenantId = String(r.roomTenantId ?? r.room_tenant_id ?? r.id ?? r.tenantId ?? "");
        if (!roomTenantId) return null;
        const name = String(r.tenantName ?? r.name ?? r.tenant_name ?? "Tenant");
        const room = String(r.roomNumber ?? r.room_number ?? "—");
        const amount = Number(
          (r as any).amountOutstanding ?? r.amountDue ?? r.amount_due ?? r.pendingAmount ?? r.amount ?? 0,
        );
        const dueCount = Number(r.dueCount ?? r.due_count ?? 1) || 1;
        const statusStr = String(r.status ?? r.stayStatus ?? "").toLowerCase();
        const isMovedOut = statusStr === "inactive" || statusStr === "moved_out" || statusStr === "left";
        const elig = eligibilityMap.get(roomTenantId);

        let reason: ReminderRow["reason"] = null;
        let eligible = true;
        if (isMovedOut) {
          reason = "MOVED_OUT";
          eligible = false;
        } else if (elig) {
          eligible = elig.eligible;
          reason = elig.reason;
        } else if (amount <= 0) {
          reason = "NO_DUES";
          eligible = false;
        }

        return {
          roomTenantId,
          tenantId: r.tenantId ? String(r.tenantId) : undefined,
          name,
          room,
          amount,
          dueCount,
          breakdown: amount > 0 ? [{ type: "rent" as const, label: "Monthly Rent", amount }] : ([] as RentReminderBreakdownItem[]),
          oldestDueDate: null,
          daysOverdue: 0,
          eligible,
          reason,
        };
      })
      .filter((x): x is ReminderRow => x !== null);
  }, [candidatesQuery.data, rentQuery.data, eligibilityMap]);

  const counts = useMemo(() => {
    const withDues = rows.filter((r) => r.amount > 0).length;
    const eligible = rows.filter((r) => r.eligible).length;
    const ineligible = rows.length - eligible;
    return { all: rows.length, withDues, eligible, ineligible };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "eligible" && !r.eligible) return false;
      if (filter === "ineligible" && r.eligible) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.room.toLowerCase().includes(q);
    });
  }, [rows, filter, search]);

  const eligibleRows = useMemo(() => rows.filter((r) => r.eligible), [rows]);
  const selectedRows = useMemo(() => eligibleRows.filter((r) => selectedIds.has(r.roomTenantId)), [eligibleRows, selectedIds]);
  const selectedTotal = useMemo(() => selectedRows.reduce((s, r) => s + r.amount, 0), [selectedRows]);

  const allEligibleSelected = eligibleRows.length > 0 && eligibleRows.every((r) => selectedIds.has(r.roomTenantId));

  const toggleSelectAll = () => {
    if (allEligibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(eligibleRows.map((r) => r.roomTenantId)));
    }
  };

  const toggleRow = (row: ReminderRow) => {
    if (!row.eligible) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(row.roomTenantId)) next.delete(row.roomTenantId);
      else next.add(row.roomTenantId);
      return next;
    });
  };

  const handleSend = async () => {
    if (!selectedPgId || selectedRows.length === 0) return;
    setConfirmOpen(false);
    setSending(true);
    try {
      const ids = selectedRows.map((r) => r.roomTenantId);
      const res = await sendBulkRentReminders(selectedPgId, ids, false);
      const map: Record<string, BulkRentReminderResultItem> = {};
      for (const item of res.results ?? []) {
        map[item.roomTenantId] = item;
      }
      setResultsById(map);
      setRunSummary({
        sent: res.summary?.sent ?? 0,
        skipped: res.summary?.skipped ?? 0,
        failed: res.summary?.failed ?? 0,
      });
      setSelectedIds(new Set());
      invalidateMoney(queryClient, selectedPgId);
      toast({
        title: `Sent ${res.summary?.sent ?? 0} reminder(s)`,
        description: res.summary?.failed ? `${res.summary.failed} failed — see details below.` : undefined,
      });
    } catch (e: any) {
      toast({ title: "Could not send reminders", description: e?.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const handleRetryOne = async (roomTenantId: string) => {
    if (!selectedPgId) return;
    try {
      await sendWhatsAppRentReminder(selectedPgId, roomTenantId, { forceResend: true });
      setResultsById((prev) => ({
        ...prev,
        [roomTenantId]: { roomTenantId, status: "sent", code: null },
      }));
      invalidateMoney(queryClient, selectedPgId);
      toast({ title: "Reminder sent" });
    } catch (e: any) {
      toast({ title: "Retry failed", description: e?.message, variant: "destructive" });
    }
  };

  const previewTarget = selectedRows[previewIdx % Math.max(1, selectedRows.length)] ?? eligibleRows[0] ?? rows[0];
  const pgName = selectedPg?.name || "PG Ease";
  const monthLabel = formatMonth(month, year);
  const dueDateDisplay = previewTarget?.oldestDueDate ? formatDate(previewTarget.oldestDueDate) : `05 ${monthLabel.slice(0, 3)} ${year}`;
  const isOverdue = (previewTarget?.daysOverdue ?? 0) > 0;

  const isLoading = candidatesQuery.isLoading && rentQuery.isLoading;

  return (
    <div className="min-h-screen bg-[var(--ms-page)] pb-[calc(var(--ms-bottomnav-h)+var(--ms-safe-bottom)+116px)]">
      <div className="pt-1 space-y-3">
        {/* Live summary card */}
        <MobileCard className="space-y-3">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--ms-divider)]">
            <span className="text-[12px] font-semibold text-[var(--ms-ink-2)] truncate">
              {pgName} · {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                void candidatesQuery.refetch();
                void rentQuery.refetch();
                void eligibilityQuery.refetch();
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ms-border)] bg-[var(--ms-page)] text-[var(--ms-ink-2)] active:scale-95 transition-transform cursor-pointer shrink-0"
              aria-label="Refresh reminders"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", (candidatesQuery.isFetching || rentQuery.isFetching) && "animate-spin")} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <p className="text-[11.5px] text-[var(--ms-ink-3)]">With dues</p>
              <p className="text-[20px] font-semibold text-[var(--ms-ink)] tabular-nums">{counts.withDues}</p>
            </div>
            <div>
              <p className="text-[11.5px] text-[var(--ms-ink-3)]">Selected</p>
              <p className="text-[20px] font-semibold text-[var(--ms-brand-text)] tabular-nums">{selectedRows.length}</p>
            </div>
            <div className="text-right">
              <p className="text-[11.5px] text-[var(--ms-ink-3)]">Selected total</p>
              <p className="text-[17px] font-semibold text-[var(--ms-ink)] tabular-nums">{formatINR(selectedTotal)}</p>
            </div>
          </div>
          <div className="pt-2 border-t border-[var(--ms-divider)] flex items-center justify-between gap-2">
            <span className="text-[12px] text-[var(--ms-ink-3)]">
              {counts.eligible} ready for WhatsApp
            </span>
            <button
              type="button"
              onClick={toggleSelectAll}
              disabled={eligibleRows.length === 0}
              className="text-[13px] font-semibold text-[var(--ms-brand-text)] disabled:opacity-40 cursor-pointer"
            >
              {allEligibleSelected ? "Clear selection" : "Select all eligible"}
            </button>
          </div>
        </MobileCard>

        {runSummary && (
          <MobileCard className="border-[var(--ms-brand-600-a40)] bg-[var(--ms-brand-50)]/50">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--ms-ink)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--ms-success)] shrink-0" />
              <span>
                Sent {runSummary.sent} · Skipped {runSummary.skipped} · Failed {runSummary.failed}
              </span>
            </div>
          </MobileCard>
        )}

        {/* Search + FilterChips */}
        <div className="relative">
          <Search className="h-4 w-4 text-[var(--ms-ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tenant or room"
            className="w-full h-11 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] pl-10 pr-4 text-[14px] text-[var(--ms-ink)] placeholder:text-[var(--ms-placeholder)] focus:outline-none focus:border-[var(--ms-brand-600)]"
          />
        </div>

        <FilterChips
          items={[
            { id: "all", label: "All", count: counts.all },
            { id: "eligible", label: "Ready", count: counts.eligible },
            { id: "ineligible", label: "Not eligible", count: counts.ineligible },
          ]}
          value={filter}
          onChange={(v) => setFilter(v)}
        />

        {/* WhatsApp preview card */}
        {previewTarget && (
          <MobileCard className="p-0 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--ms-divider)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <WhatsAppIcon className="h-4 w-4 text-[#25D366] shrink-0" />
                <span className="text-[13px] font-semibold text-[var(--ms-ink)] truncate">WhatsApp preview</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {selectedRows.length > 1 && (
                  <div className="flex items-center gap-1 text-[11.5px] text-[var(--ms-ink-3)] tabular-nums">
                    <button
                      type="button"
                      onClick={() => setPreviewIdx((i) => (i - 1 + selectedRows.length) % selectedRows.length)}
                      aria-label="Previous preview"
                      className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-[var(--ms-page)]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span>{(previewIdx % selectedRows.length) + 1} of {selectedRows.length}</span>
                    <button
                      type="button"
                      onClick={() => setPreviewIdx((i) => (i + 1) % selectedRows.length)}
                      aria-label="Next preview"
                      className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-[var(--ms-page)]"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                <StatusChip label="Pay link · 7d" tone="teal" />
              </div>
            </div>
            <div className="p-3 bg-[#ECE5DD] dark:bg-[#0B141A]">
              <div className="rounded-xl bg-[#D9FDD3] dark:bg-[#005C4B] text-[#111B21] dark:text-[#E9EDEF] p-3 shadow-xs space-y-2 max-w-[92%]">
                <p className="text-[12.5px] leading-relaxed">
                  {isOverdue
                    ? `Hi ${previewTarget.name}, your rent of ${formatINR(previewTarget.amount)} for ${pgName} is overdue by ${previewTarget.daysOverdue} days.`
                    : `Hi ${previewTarget.name}, your rent reminder for ${pgName}: ${formatINR(previewTarget.amount)} due on ${dueDateDisplay}.`}
                </p>
                <div className="pt-1.5 border-t border-black/10 dark:border-white/15 flex items-center justify-center gap-1.5 text-[#027EB5] dark:text-[#53BDEB] text-[12.5px] font-semibold">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Pay now</span>
                </div>
              </div>
            </div>
          </MobileCard>
        )}

        {/* Candidate list */}
        {isLoading ? (
          <SkeletonCardList count={4} />
        ) : filteredRows.length === 0 ? (
          <MobileCard>
            <MascotEmptyState
              variant="empty"
              title="No tenants match"
              message="Try clearing your search or switching filter tabs."
            />
          </MobileCard>
        ) : (
          <div className="space-y-2.5">
            {filteredRows.map((row) => {
              const checked = selectedIds.has(row.roomTenantId);
              const badge = reasonBadge(row.reason);
              const result = resultsById[row.roomTenantId];
              return (
                <MobileCard
                  key={row.roomTenantId}
                  className={cn("p-3.5 space-y-2", !row.eligible && "opacity-65")}
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={!row.eligible}
                      onClick={() => toggleRow(row)}
                      aria-label={`Select ${row.name}`}
                      className={cn(
                        "h-6 w-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer",
                        checked
                          ? "bg-[var(--ms-brand-600)] border-[var(--ms-brand-600)] text-white"
                          : "border-[var(--ms-border)] bg-[var(--ms-card)]",
                        !row.eligible && "opacity-40 cursor-not-allowed",
                      )}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDetailRow(row)}
                      className="min-w-0 flex-1 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <Avatar name={row.name} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-semibold text-[var(--ms-ink)] truncate">{row.name}</p>
                        <p className="text-[12.5px] text-[var(--ms-ink-3)] truncate">
                          Room {row.room} · {row.dueCount} {row.dueCount === 1 ? "due" : "dues"}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <p className="text-[15px] font-semibold text-[var(--ms-ink)] tabular-nums">
                          {formatINR(row.amount)}
                        </p>
                        {row.daysOverdue > 0 ? (
                          <StatusChip label={`Overdue ${row.daysOverdue}d`} tone="error" />
                        ) : badge ? (
                          <StatusChip label={badge.label} tone={badge.tone} />
                        ) : null}
                      </div>
                    </button>
                  </div>

                  {result && result.status === "failed" && (
                    <div className="pt-2 border-t border-[var(--ms-divider)] flex items-center justify-between gap-2 text-[12px] text-[var(--ms-error)]">
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{result.message || "Delivery failed"}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleRetryOne(row.roomTenantId)}
                        className="font-semibold text-[var(--ms-brand-text)] shrink-0 cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </MobileCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Sticky glass action bar */}
      <StickyActionBar helperText="Each tenant can get one rent reminder per day">
        <PrimaryButton
          type="button"
          className="w-full"
          disabled={selectedRows.length === 0 || sending}
          onClick={() => setConfirmOpen(true)}
        >
          <WhatsAppIcon className="h-4 w-4 shrink-0" />
          <span>{sending ? "Sending…" : `Send WhatsApp reminder (${selectedRows.length})`}</span>
        </PrimaryButton>
      </StickyActionBar>

      {/* Breakdown bottom sheet */}
      <BottomSheet
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title={detailRow ? `${detailRow.name} · Dues` : ""}
      >
        {detailRow && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-[var(--ms-ink-3)]">Total outstanding</span>
              <span className="text-[18px] font-semibold text-[var(--ms-ink)] tabular-nums">
                {formatINR(detailRow.amount)}
              </span>
            </div>
            <div className="divide-y divide-[var(--ms-divider)] rounded-2xl border border-[var(--ms-border)] overflow-hidden">
              {detailRow.breakdown.map((b, i) => (
                <div key={i} className="p-3.5 flex items-center justify-between gap-3 bg-[var(--ms-card)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {b.type === "electricity" && (
                      <span className="h-7 w-7 rounded-lg bg-[var(--ms-tone-amber-bg)] text-[var(--ms-tone-amber-fg)] flex items-center justify-center shrink-0">
                        <Zap className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-[var(--ms-ink)] truncate">{b.label}</p>
                      {b.dueDate && <DatePill date={b.dueDate} className="mt-1" />}
                    </div>
                  </div>
                  <span className="text-[14px] font-semibold text-[var(--ms-ink)] tabular-nums shrink-0">
                    {formatINR(b.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Send WhatsApp reminders?"
        description={`Send rent reminders to ${selectedRows.length} tenant(s) totalling ${formatINR(selectedTotal)}.`}
        confirmLabel={`Send (${selectedRows.length})`}
        onConfirm={() => void handleSend()}
      />
    </div>
  );
}
