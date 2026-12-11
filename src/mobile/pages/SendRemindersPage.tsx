import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  RefreshCw,
  Search,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useApp } from "@/context/AppContext";
import {
  useRentCollectionDashboard,
  useRentReminderEligibility,
} from "@/hooks/usePropertyOwnerQueries";
import {
  type BulkRentReminderResultItem,
  type RentDashboardTenantRow,
  type RentReminderEligibilityItem,
  sendBulkRentReminders,
  sendWhatsAppRentReminder,
} from "@/api/propertyOwner";
import { formatINR } from "@/mobile/utils/formatters";
import { MobileSubHeader } from "@/mobile/components/ui/MobileHeaders";
import {
  Avatar,
  ConfirmDialog,
  FilterChips,
  MobileCard,
  OutlineButton,
  PrimaryButton,
  SkeletonBlock,
  StatusChip,
  type StatusChipTone,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState } from "@/mobile/components/ui/MascotStates";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { toast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

type FilterTab = "all" | "eligible" | "ineligible";

interface ReminderRow {
  roomTenantId: string;
  name: string;
  room: string;
  amount: number;
  dueCount: number;
  eligible: boolean;
  reason: "NO_PHONE" | "SENT_24H" | "NO_DUES" | "MOVED_OUT" | null;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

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
    [properties, selectedPgId]
  );

  const rentQuery = useRentCollectionDashboard(selectedPgId, month, year);
  const eligibilityQuery = useRentReminderEligibility(selectedPgId, month, year);

  const [filter, setFilter] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [resultsById, setResultsById] = useState<Record<string, BulkRentReminderResultItem>>({});
  const [runSummary, setRunSummary] = useState<{
    sent: number;
    sentToday: number;
    noPhone: number;
    failed: number;
  } | null>(null);

  // Reset per-PG local selection and previous run state on PG switch
  useEffect(() => {
    setSelectedIds(new Set());
    setResultsById({});
    setRunSummary(null);
  }, [selectedPgId]);

  const eligibilityMap = useMemo(() => {
    const map = new Map<string, RentReminderEligibilityItem>();
    const list = eligibilityQuery.data ?? [];
    for (const item of list) {
      map.set(item.roomTenantId, item);
    }
    return map;
  }, [eligibilityQuery.data]);

  const rows = useMemo<ReminderRow[]>(() => {
    const unpaidRaw: RentDashboardTenantRow[] = rentQuery.data?.unpaidTenants ?? [];
    return unpaidRaw
      .map((r) => {
        const roomTenantId = String(r.roomTenantId ?? r.room_tenant_id ?? r.id ?? r.tenantId ?? "");
        if (!roomTenantId) return null;
        const name = String(r.tenantName ?? r.name ?? r.tenant_name ?? "Tenant");
        const room = String(r.roomNumber ?? r.room_number ?? "—");
        const amount = Number(r.amountDue ?? r.amount_due ?? r.pendingAmount ?? r.amount ?? 0);
        const dueCount = Number(r.dueCount ?? r.due_count ?? 1) || 1;
        const statusStr = String(r.status ?? r.stayStatus ?? "").toLowerCase();
        const isMovedOut =
          statusStr === "inactive" || statusStr === "moved_out" || statusStr === "left";

        const elig = eligibilityMap.get(roomTenantId);
        let reason: ReminderRow["reason"] = null;
        let eligible = true;

        if (isMovedOut) {
          reason = "MOVED_OUT";
          eligible = false;
        } else if (elig) {
          eligible = elig.eligible;
          reason = elig.reason;
        } else {
          const phone = String(
            r.phone ?? r.mobileContactNumber ?? r.mobileNumber ?? r.contactNumber ?? ""
          ).trim();
          if (r.hasPhone === false || (r.phone !== undefined && !phone)) {
            eligible = false;
            reason = "NO_PHONE";
          } else if (amount <= 0) {
            eligible = false;
            reason = "NO_DUES";
          }
        }

        return {
          roomTenantId,
          name,
          room,
          amount,
          dueCount,
          eligible,
          reason,
        } satisfies ReminderRow;
      })
      .filter((row): row is ReminderRow => row !== null);
  }, [rentQuery.data?.unpaidTenants, eligibilityMap]);

  // Keep selectedIds pruned to currently eligible rows
  useEffect(() => {
    const eligibleSet = new Set(rows.filter((r) => r.eligible).map((r) => r.roomTenantId));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (eligibleSet.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "eligible" && !row.eligible) return false;
      if (filter === "ineligible" && row.eligible) return false;
      if (!q) return true;
      return row.name.toLowerCase().includes(q) || row.room.toLowerCase().includes(q);
    });
  }, [rows, filter, search]);

  const eligibleRows = useMemo(() => rows.filter((r) => r.eligible), [rows]);
  const selectedRows = useMemo(
    () => rows.filter((r) => selectedIds.has(r.roomTenantId)),
    [rows, selectedIds]
  );
  const selectedAmount = useMemo(
    () => selectedRows.reduce((acc, r) => acc + r.amount, 0),
    [selectedRows]
  );

  const failedIds = useMemo(
    () =>
      Object.values(resultsById)
        .filter((r) => r.status === "failed")
        .map((r) => r.roomTenantId),
    [resultsById]
  );

  const allEligibleSelected =
    eligibleRows.length > 0 && eligibleRows.every((r) => selectedIds.has(r.roomTenantId));

  const toggleRow = (row: ReminderRow) => {
    if (!row.eligible || sending) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(row.roomTenantId)) next.delete(row.roomTenantId);
      else next.add(row.roomTenantId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (sending) return;
    if (allEligibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(eligibleRows.map((r) => r.roomTenantId)));
    }
  };

  const dispatchReminders = async (idsToSend: string[]) => {
    if (!selectedPgId || idsToSend.length === 0) return;
    setSending(true);
    setConfirmOpen(false);
    try {
      let results: BulkRentReminderResultItem[] = [];
      try {
        const res = await sendBulkRentReminders(selectedPgId, idsToSend);
        results = res.results ?? [];
      } catch (err: unknown) {
        const status = (err as { status?: number })?.status;
        if (status !== 404) throw err;
        // Graceful fallback if bulk route is unavailable on older backend
        for (const rtId of idsToSend) {
          try {
            await sendWhatsAppRentReminder(selectedPgId, rtId);
            results.push({ roomTenantId: rtId, status: "sent", code: null });
          } catch (singleErr: unknown) {
            const msg = singleErr instanceof Error ? singleErr.message : "Failed";
            results.push({
              roomTenantId: rtId,
              status: msg.toLowerCase().includes("24") ? "skipped" : "failed",
              code: msg.toLowerCase().includes("24") ? "SENT_24H" : "FAILED",
              message: msg,
            });
          }
        }
      }

      const nextMap: Record<string, BulkRentReminderResultItem> = { ...resultsById };
      let sent = 0;
      let sentToday = 0;
      let noPhone = 0;
      let failed = 0;

      for (const item of results) {
        nextMap[item.roomTenantId] = item;
        if (item.status === "sent") sent += 1;
        else if (item.status === "skipped") {
          if (item.code === "NO_PHONE") noPhone += 1;
          else sentToday += 1;
        } else {
          failed += 1;
        }
      }

      setResultsById(nextMap);
      setRunSummary({ sent, sentToday, noPhone, failed });
      setSelectedIds(new Set());

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rent-reminder-eligibility", selectedPgId] }),
        queryClient.invalidateQueries({ queryKey: ["rent-collection-dashboard", selectedPgId] }),
      ]);

      toast({
        title: "Reminders processed",
        description: `Sent ${sent}${sentToday ? ` · Sent today ${sentToday}` : ""}${noPhone ? ` · No mobile ${noPhone}` : ""}${failed ? ` · Failed ${failed}` : ""}`,
        variant: failed > 0 && sent === 0 ? "destructive" : "default",
      });
    } catch (err) {
      toast({
        title: "Could not send reminders",
        description: err instanceof Error ? err.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const sampleRow = selectedRows[0] ?? eligibleRows[0] ?? rows[0];
  const sampleFirstName = sampleRow ? sampleRow.name.split(" ")[0] : "Rahul";
  const sampleAmount = sampleRow ? formatINR(sampleRow.amount) : "₹8,500";
  const currentMonthLabel = `${MONTH_NAMES[now.getMonth()]} ${year}`;

  const isLoading = rentQuery.isLoading || eligibilityQuery.isLoading;

  return (
    <div className="min-h-screen bg-[var(--ms-page)] text-[var(--ms-ink)] flex flex-col pb-[calc(140px+env(safe-area-inset-bottom,0px))]">
      <MobileSubHeader
        title="Send Rent Reminders"
        subtitle={
          selectedPg?.name
            ? `${selectedPg.name} · ${currentMonthLabel}`
            : `Select tenants with pending dues · ${currentMonthLabel}`
        }
      />

      <main className="w-full max-w-[680px] mx-auto px-4 pt-4 space-y-3.5 flex-1">
        {/* Error state */}
        {rentQuery.isError && (
          <MobileCard className="p-4 border border-[var(--ms-error-border)] bg-[var(--ms-error-bg)]">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 text-[var(--ms-error-icon)] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[var(--ms-error)]">
                  Unable to load pending dues
                </p>
                <p className="text-[12px] text-[var(--ms-error)] opacity-90 mt-0.5">
                  Please check your connection and try refreshing.
                </p>
                <OutlineButton
                  type="button"
                  onClick={() => {
                    rentQuery.refetch();
                    eligibilityQuery.refetch();
                  }}
                  className="mt-2.5 h-8 px-3 text-[12px]"
                >
                  Retry
                </OutlineButton>
              </div>
            </div>
          </MobileCard>
        )}

        {/* Summary Card */}
        <MobileCard className="p-4">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <p className="text-[11px] font-medium text-[var(--ms-ink-3)]">
                Tenants with dues
              </p>
              <p className="text-[18px] font-bold text-[var(--ms-ink)] tabular-nums mt-0.5">
                {isLoading ? "—" : rows.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[var(--ms-ink-3)]">Selected</p>
              <p className="text-[18px] font-bold text-[var(--ms-brand-600)] tabular-nums mt-0.5">
                {selectedIds.size}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium text-[var(--ms-ink-3)]">
                Selected amount
              </p>
              <p className="text-[18px] font-bold text-[var(--ms-ink)] tabular-nums mt-0.5">
                {formatINR(selectedAmount)}
              </p>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--ms-divider)] flex items-center justify-between gap-2">
            <span className="text-[12px] text-[var(--ms-ink-3)]">
              {eligibleRows.length} ready to receive WhatsApp reminder
            </span>
            <button
              type="button"
              disabled={eligibleRows.length === 0 || sending}
              onClick={toggleSelectAll}
              className="text-[12.5px] font-semibold text-[var(--ms-brand-text)] disabled:opacity-40 cursor-pointer shrink-0 min-h-[32px] px-2"
            >
              {allEligibleSelected ? "Deselect all" : "Select all"}
            </button>
          </div>
        </MobileCard>

        {/* Run summary banner */}
        {runSummary && (
          <MobileCard className="p-3.5 border border-[var(--ms-border)] bg-[var(--ms-card)]">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="h-4.5 w-4.5 text-[var(--ms-success-icon)] shrink-0 mt-0.5" />
                <div className="text-[12.5px] text-[var(--ms-ink)]">
                  <p className="font-semibold">
                    Sent {runSummary.sent} · Already reminded today {runSummary.sentToday} · No mobile{" "}
                    {runSummary.noPhone} · Failed {runSummary.failed}
                  </p>
                </div>
              </div>
              {failedIds.length > 0 && (
                <OutlineButton
                  type="button"
                  disabled={sending}
                  onClick={() => dispatchReminders(failedIds)}
                  className="h-8 px-2.5 text-[12px] shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1" />
                  Retry failed ({failedIds.length})
                </OutlineButton>
              )}
            </div>
          </MobileCard>
        )}

        {/* Search + Filter Chips */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-[var(--ms-ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tenant or room"
              className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[var(--ms-card)] border border-[var(--ms-border)] text-[14px] text-[var(--ms-ink)] placeholder:text-[var(--ms-placeholder)] focus:outline-none focus:ring-2 focus:ring-[var(--ms-brand-600)]/25"
            />
          </div>

          <FilterChips<FilterTab>
            value={filter}
            onChange={setFilter}
            items={[
              { id: "all", label: "All", count: rows.length },
              { id: "eligible", label: "Ready", count: eligibleRows.length },
              {
                id: "ineligible",
                label: "Unavailable",
                count: rows.length - eligibleRows.length,
              },
            ]}
          />
        </div>

        {/* Collapsible WhatsApp Message Preview */}
        <MobileCard className="overflow-hidden">
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--ms-page)]/60 transition-colors"
            aria-expanded={previewOpen}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="h-4 w-4 text-[var(--ms-brand-600)] shrink-0" />
              <span className="text-[13px] font-semibold text-[var(--ms-ink)] truncate">
                WhatsApp message preview
              </span>
              <StatusChip tone="teal" label="Pay link included" />
            </div>
            {previewOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
            )}
          </button>

          {previewOpen && (
            <div className="px-4 pb-3.5 pt-2 border-t border-[var(--ms-divider)] bg-[var(--ms-page)]/40">
              <div className="rounded-xl p-3 bg-[var(--ms-card)] border border-[var(--ms-border)] text-[12.5px] leading-relaxed text-[var(--ms-ink)] space-y-1.5">
                <p>
                  Hi <span className="font-semibold">{sampleFirstName}</span>, your rent reminder
                  for <span className="font-semibold">{selectedPg?.name || "your PG"}</span>:
                </p>
                <p>
                  • Amount due: <span className="font-semibold">{sampleAmount}</span>
                </p>
                <p>
                  • Period: <span className="font-semibold">{currentMonthLabel}</span>
                </p>
                <p className="text-[11.5px] text-[var(--ms-ink-3)] pt-1">
                  Includes a direct{" "}
                  <span className="font-medium text-[var(--ms-brand-text)]">Pay Now</span> payment
                  link so your tenant can settle immediately via UPI or card.
                </p>
              </div>
            </div>
          )}
        </MobileCard>

        {/* Tenant Rows */}
        {isLoading ? (
          <div className="space-y-2.5">
            <SkeletonBlock className="h-[72px] rounded-2xl" />
            <SkeletonBlock className="h-[72px] rounded-2xl" />
            <SkeletonBlock className="h-[72px] rounded-2xl" />
          </div>
        ) : filteredRows.length === 0 ? (
          <MobileCard className="p-6">
            <MascotEmptyState
              title={rows.length === 0 ? "All rent dues settled" : "No matching tenants"}
              message={
                rows.length === 0
                  ? "Every active tenant in this PG has cleared their dues for this month."
                  : "Try clearing your search or switching the filter above."
              }
            />
          </MobileCard>
        ) : (
          <div className="space-y-2">
            {filteredRows.map((row) => {
              const isChecked = selectedIds.has(row.roomTenantId);
              const badge = reasonBadge(row.reason);
              const runItem = resultsById[row.roomTenantId];

              return (
                <div
                  key={row.roomTenantId}
                  role="button"
                  tabIndex={row.eligible ? 0 : -1}
                  aria-disabled={!row.eligible}
                  onClick={() => toggleRow(row)}
                  onKeyDown={(e) => {
                    if (row.eligible && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      toggleRow(row);
                    }
                  }}
                  className={cn(
                    "w-full rounded-2xl border p-3.5 flex items-center gap-3 transition-colors select-none",
                    row.eligible
                      ? "bg-[var(--ms-card)] cursor-pointer active:scale-[0.995]"
                      : "bg-[var(--ms-page)] opacity-75 cursor-not-allowed",
                    isChecked
                      ? "border-[var(--ms-brand-600)] ring-1 ring-[var(--ms-brand-600)]/30"
                      : "border-[var(--ms-border)]"
                  )}
                >
                  {/* Checkbox */}
                  <div
                    className={cn(
                      "h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors",
                      !row.eligible
                        ? "border-[var(--ms-border)] bg-[var(--ms-page)]"
                        : isChecked
                          ? "bg-[var(--ms-brand-600)] border-[var(--ms-brand-600)] text-white"
                          : "border-[var(--ms-border)] bg-[var(--ms-card)]"
                    )}
                  >
                    {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </div>

                  <Avatar name={row.name} size={36} />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <p className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
                        {row.name}
                      </p>
                      {badge && <StatusChip tone={badge.tone} label={badge.label} />}
                      {runItem && (
                        <StatusChip
                          tone={
                            runItem.status === "sent"
                              ? "success"
                              : runItem.status === "skipped"
                                ? "neutral"
                                : "error"
                          }
                          label={
                            runItem.status === "sent"
                              ? "Sent"
                              : runItem.status === "skipped"
                                ? runItem.code === "NO_PHONE"
                                  ? "No mobile"
                                  : "Sent today"
                                : "Failed"
                          }
                        />
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--ms-ink-3)] truncate mt-0.5">
                      Room {row.room} · {row.dueCount} {row.dueCount === 1 ? "due" : "dues"}
                    </p>
                    {runItem?.status === "failed" && runItem.message && (
                      <p className="text-[11px] text-[var(--ms-error)] truncate mt-0.5">
                        {runItem.message}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--ms-page)] border border-[var(--ms-border)] text-[13px] font-bold text-[var(--ms-ink)] tabular-nums">
                      {formatINR(row.amount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Sticky Footer Action */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-[var(--ms-card)]/95 backdrop-blur-md border-t border-[var(--ms-border)] px-4 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom,0px))]">
        <div className="max-w-[680px] mx-auto space-y-2">
          <p className="text-[11.5px] text-center text-[var(--ms-ink-3)]">
            Each tenant can get one rent reminder per day.
          </p>
          <PrimaryButton
            type="button"
            disabled={selectedIds.size === 0 || sending}
            onClick={() => setConfirmOpen(true)}
            className="w-full h-12 rounded-xl flex items-center justify-center gap-2 font-semibold"
          >
            {sending ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Sending reminders ({selectedIds.size})…
              </>
            ) : (
              <>
                <WhatsAppIcon className="h-4.5 w-4.5 shrink-0" />
                Send on WhatsApp ({selectedIds.size})
              </>
            )}
          </PrimaryButton>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Send WhatsApp rent reminders?"
        description={`Send ${selectedIds.size} WhatsApp rent ${selectedIds.size === 1 ? "reminder" : "reminders"} totaling ${formatINR(selectedAmount)}? Each tenant receives at most one reminder per 24 hours.`}
        confirmLabel={`Send (${selectedIds.size})`}
        onConfirm={() => dispatchReminders(Array.from(selectedIds))}
      />
    </div>
  );
}
