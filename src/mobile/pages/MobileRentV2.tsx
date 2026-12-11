import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Check, Copy, FileText, History, Plus, Search, Share2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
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
  const { summary, refetchAll } = usePropertySummary(selectedPgId);
  const { isOffline, lastUpdated } = useNetworkStatus();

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
        label = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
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
        header={<MobileAppHeader title="Rent" />}
      >
        <div className="px-4 pt-4 space-y-4">
          {/* Teal Hero Revenue Card — Clean overlap, NO INR badge */}
          <div className="ms-header-gradient rounded-[20px] p-5 text-white shadow-lg">
            <div className="text-[13px] text-white/85 font-medium">Total Collected Today</div>
            <div className="text-[32px] font-semibold leading-tight mt-1 tabular-nums">
              {formatINR(collectedToday)}
            </div>

            <div className="flex items-end justify-between gap-3 mt-4 pt-3 border-t border-white/15">
              <div>
                <div className="text-[11px] text-white/75">Monthly Revenue</div>
                <div className="text-[18px] font-semibold tabular-nums mt-0.5">
                  {formatINR(monthlyRevenue || summary.collectedThisMonth)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/finance")}
                className="inline-flex items-center gap-1 px-3 h-10 min-h-[44px] rounded-2xl bg-white/15 border border-white/25 text-white text-[13px] font-semibold active:scale-95 transition-transform cursor-pointer"
              >
                <span>Finance</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/payment-approvals")}
                className="inline-flex items-center gap-1.5 px-3 h-10 min-h-[44px] rounded-2xl bg-white/15 border border-white/25 text-white text-[13px] font-semibold active:scale-95 transition-transform cursor-pointer"
              >
                <span>Approvals</span>
                {reviewCount > 0 && (
                  <span className="rounded-full bg-white text-[var(--ms-brand-800)] px-1.5 py-0.2 text-[11px] font-bold">
                    {reviewCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => guardOnline("record a payment", onReceiveClick)}
                className="inline-flex items-center gap-1.5 px-4 h-10 min-h-[44px] rounded-2xl bg-white text-[var(--ms-brand-800)] text-[14px] font-semibold shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                <Plus className="h-4 w-4" />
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
                <SectionHeader title="Recent Transactions" />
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

      {/* Transaction Detail Sheet (Preserves all ledger columns on mobile) */}
      <BottomSheet open={Boolean(selectedTx)} onClose={() => setSelectedTx(null)} title="Transaction Details">
        {selectedTx && (
          <div className="space-y-4 text-[13px]">
            <div className="rounded-2xl bg-[var(--ms-teal-50)] px-4 py-3 text-center">
              <div className="text-[11px] font-medium text-[var(--ms-ink-3)]">
                {selectedTx.tenantName || "Resident"} · Room {selectedTx.roomNumber || "—"}
              </div>
              <MoneyText
                amount={selectedTx.amountPaid}
                className="text-2xl font-extrabold text-[var(--ms-teal)] tabular-nums block mt-0.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--ms-divider)] p-3.5 text-xs">
              <div>
                <div className="text-[11px] text-[var(--ms-ink-3)]">Date &amp; Time</div>
                <div className="font-semibold text-[var(--ms-ink)] mt-0.5">
                  {(() => {
                    const rawDate = selectedTx.paymentDate || selectedTx.paidAt || selectedTx.createdAt;
                    if (!rawDate) return "—";
                    const d = new Date(rawDate);
                    return Number.isNaN(d.getTime())
                      ? rawDate
                      : d.toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        });
                  })()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ms-ink-3)]">Mode</div>
                <div className="font-semibold text-[var(--ms-ink)] mt-0.5">{selectedTx.paymentMethod || "—"}</div>
              </div>
              {selectedTx.collectedBy && (
                <div>
                  <div className="text-[11px] text-[var(--ms-ink-3)]">Collected By</div>
                  <div className="font-semibold text-[var(--ms-ink)] mt-0.5">{selectedTx.collectedBy}</div>
                </div>
              )}
              <div>
                <div className="text-[11px] text-[var(--ms-ink-3)]">Receipt #</div>
                <div className="font-mono text-[12px] text-[var(--ms-ink)] mt-0.5">
                  {selectedTx.receiptNumber || "—"}
                </div>
              </div>
              {(selectedTx.utrNumber || selectedTx.reference) && (
                <div className="col-span-2">
                  <div className="text-[11px] text-[var(--ms-ink-3)]">UTR / Ref</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] text-[var(--ms-ink)] break-all">
                      {selectedTx.utrNumber || selectedTx.reference}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const val = String(selectedTx.utrNumber || selectedTx.reference || "");
                        navigator.clipboard?.writeText(val);
                        setCopiedUtr(true);
                        setTimeout(() => setCopiedUtr(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ms-divider)] px-2 py-1 text-[11px] font-medium text-[var(--ms-ink-2)] shrink-0"
                    >
                      {copiedUtr ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedUtr ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {selectedTx.notes && (
              <div className="pt-2 border-t border-[var(--ms-divider)]">
                <div className="text-[11px] text-[var(--ms-ink-3)]">Notes</div>
                <div className="mt-0.5 text-[var(--ms-ink)]">
                  {typeof selectedTx.notes === "string"
                    ? selectedTx.notes
                    : (selectedTx.notes as any)?.notes || JSON.stringify(selectedTx.notes)}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[var(--ms-divider)] flex items-center gap-2">
              {selectedTx.receiptNumber && (
                <button
                  type="button"
                  onClick={() => {
                    const msg = `PG Ease Rent Receipt #${selectedTx.receiptNumber}\nTenant: ${selectedTx.tenantName || "Resident"}\nRoom: ${selectedTx.roomNumber || "—"}\nAmount: ₹${selectedTx.amountPaid}`;
                    if (navigator.share) {
                      navigator.share({ title: `Receipt #${selectedTx.receiptNumber}`, text: msg }).catch(() => {});
                    } else {
                      navigator.clipboard?.writeText(msg);
                    }
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--ms-divider)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ms-ink)]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share receipt
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedTx(null);
                  onChangeSubTab("register");
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--ms-teal-50)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ms-teal)]"
              >
                <FileText className="h-3.5 w-3.5" />
                View in Register
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
