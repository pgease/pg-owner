import React, { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  X,
  AlertCircle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPaymentVerifications, type PaymentVerificationItem } from "@/api/propertyOwner";
import { useReviewPayment } from "@/hooks/useReviewPayment";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { PageScaffold } from "@/mobile/components/ui/PageScaffold";
import {
  Avatar,
  ConfirmDialog,
  MobileCard,
  MoneyText,
  OutlineButton,
  SegmentedTabs,
  SkeletonBlock,
  StatusChip,
} from "@/mobile/components/ui/Primitives";
import { MascotErrorState } from "@/mobile/components/ui/MascotStates";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import { CanAccess, CanAccessPage } from "@/components/PermissionGuard";
import { cn } from "@/lib/utils";

type ApprovalTab = "pending_verification" | "success" | "rejected";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const STRINGS = {
  title: "Payment Approvals",
  tabs: {
    pending: "To verify",
    approved: "Approved",
    rejected: "Rejected",
  },
  empty: {
    pendingTitle: "Nothing to verify",
    pendingBody: "Payments your tenants record will wait here until you approve or reject them.",
    approvedTitle: "No approved manual payments",
    approvedBody: "Direct UPI and cash handover claims you approve will appear here.",
    rejectedTitle: "No rejected payments",
    rejectedBody: "Rejected tenant payment claims and reasons will appear here.",
  },
  rejectPresets: [
    "UTR reference not found in bank statement",
    "Amount mismatch with transfer received",
    "Unclear or incomplete payment screenshot",
  ],
};

function isCashItem(item: PaymentVerificationItem): boolean {
  return (
    item.paymentMethod?.toUpperCase() === "CASH" ||
    item.utrNumber === "CASH_HANDOVER" ||
    item.utr === "CASH_HANDOVER" ||
    Boolean(item.notes && item.notes.toLowerCase().includes("cash"))
  );
}

function formatDateTime(raw?: string | null): string {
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

export default function PaymentApprovalsPage() {
  return (
    <CanAccessPage permission="account_view_dues">
      <PaymentApprovalsContent />
    </CanAccessPage>
  );
}

function PaymentApprovalsContent() {
  const { selectedPgId, properties } = useApp();
  const { isOffline, lastUpdated } = useNetworkStatus();
  const selectedPg = useMemo(
    () => (Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId) : null),
    [properties, selectedPgId],
  );

  const [tab, setTab] = useState<ApprovalTab>("pending_verification");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PaymentVerificationItem[]>([]);
  const [monthFilterActive, setMonthFilterActive] = useState(false);
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
    setItems([]);
  }, [tab, selectedPgId, monthFilterActive, selectedMonth, selectedYear]);

  const query = useQuery({
    queryKey: [
      "payment-verifications",
      "approvals",
      selectedPgId || "all",
      tab,
      page,
      monthFilterActive ? `${selectedYear}-${selectedMonth}` : "all-months",
    ],
    queryFn: () =>
      getPaymentVerifications({
        status: tab,
        source: "manual",
        propertyId: selectedPgId || undefined,
        ...(monthFilterActive ? { month: selectedMonth, year: selectedYear } : {}),
        page,
        limit: 20,
      }),
  });

  useEffect(() => {
    const incoming = query.data?.data;
    if (!Array.isArray(incoming)) return;
    if (page === 1) {
      setItems(incoming);
    } else {
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const next = [...prev];
        for (const r of incoming) {
          if (!seen.has(r.id)) next.push(r);
        }
        return next;
      });
    }
  }, [query.data, page]);

  const review = useReviewPayment({
    onSuccess: () => {
      setPage(1);
      void query.refetch();
    },
  });

  const counts = query.data?.counts ?? {
    pending: tab === "pending_verification" ? query.data?.total ?? 0 : 0,
    approved: tab === "success" ? query.data?.total ?? 0 : 0,
    rejected: tab === "rejected" ? query.data?.total ?? 0 : 0,
  };

  const tabs: Array<{ id: ApprovalTab; label: string; badge?: number }> = [
    { id: "pending_verification", label: STRINGS.tabs.pending, badge: counts.pending || undefined },
    { id: "success", label: STRINGS.tabs.approved, badge: counts.approved || undefined },
    { id: "rejected", label: STRINGS.tabs.rejected, badge: counts.rejected || undefined },
  ];

  const handleCopyUtr = (id: string, utr: string) => {
    if (!utr) return;
    navigator.clipboard?.writeText(utr);
    setCopiedId(id);
    toast({ title: "UTR copied", description: utr });
    setTimeout(() => setCopiedId(null), 1800);
  };

  const emptyCopy =
    tab === "pending_verification"
      ? { title: STRINGS.empty.pendingTitle, body: STRINGS.empty.pendingBody }
      : tab === "success"
        ? { title: STRINGS.empty.approvedTitle, body: STRINGS.empty.approvedBody }
        : { title: STRINGS.empty.rejectedTitle, body: STRINGS.empty.rejectedBody };

  return (
    <PageScaffold
      isOffline={isOffline}
      lastUpdated={lastUpdated}
      onRefresh={async () => {
        setPage(1);
        await query.refetch();
      }}
    >
      <div className="px-4 pt-4 pb-8 max-w-4xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
          <div>
            <h1 className="text-[16px] sm:text-[20px] font-bold text-[var(--ms-ink)] tracking-tight whitespace-nowrap">
              {STRINGS.title}
            </h1>
            <p className="text-[12px] text-[var(--ms-ink-3)] truncate">
              {selectedPg?.name || "All properties"}
            </p>
          </div>
          <div className="ml-auto flex items-center justify-end gap-1.5 shrink-0">
            {monthFilterActive && (
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => {
                  if (selectedMonth === 1) {
                    setSelectedMonth(12);
                    setSelectedYear((y) => y - 1);
                  } else {
                    setSelectedMonth((m) => m - 1);
                  }
                }}
                className="h-10 w-10 inline-flex items-center justify-center rounded-full border border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink)] shrink-0 cursor-pointer hover:border-[var(--ms-brand-600)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMonthFilterActive((v) => !v)}
              aria-pressed={monthFilterActive}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border h-10 px-3.5 text-[13px] font-semibold shrink-0 whitespace-nowrap cursor-pointer shadow-2xs transition-colors",
                monthFilterActive
                  ? "border-[var(--ms-brand-600)] bg-[var(--ms-brand-50)] text-[var(--ms-brand-800)]"
                  : "border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink)] hover:border-[var(--ms-brand-600)]",
              )}
            >
              <Calendar className="h-4 w-4 shrink-0 text-[var(--ms-brand-600)]" />
              <span>{monthFilterActive ? `${MONTH_SHORT[selectedMonth - 1]} ${selectedYear}` : "All months"}</span>
            </button>
            {monthFilterActive && (
              <button
                type="button"
                aria-label="Next month"
                onClick={() => {
                  if (selectedMonth === 12) {
                    setSelectedMonth(1);
                    setSelectedYear((y) => y + 1);
                  } else {
                    setSelectedMonth((m) => m + 1);
                  }
                }}
                className="h-10 w-10 inline-flex items-center justify-center rounded-full border border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink)] shrink-0 cursor-pointer hover:border-[var(--ms-brand-600)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <SegmentedTabs
          tabs={tabs}
          value={tab}
          onChange={(next) => setTab(next)}
        />

        {query.isLoading && page === 1 ? (
          <div className="space-y-3 pt-1">
            {[0, 1, 2].map((idx) => (
              <MobileCard key={idx} className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <SkeletonBlock className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <SkeletonBlock className="h-4 w-36" />
                    <SkeletonBlock className="h-3 w-28" />
                  </div>
                  <SkeletonBlock className="h-5 w-16" />
                </div>
                <SkeletonBlock className="h-8 w-full rounded-xl" />
              </MobileCard>
            ))}
          </div>
        ) : query.isError ? (
          <MobileCard className="p-4">
            <MascotErrorState
              title="Could not load payment approvals"
              message={(query.error as any)?.message || "Please check your connection and try again."}
              onRetry={() => void query.refetch()}
            />
          </MobileCard>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-6">
            <div className="h-20 w-20 rounded-full bg-[var(--ms-teal-50)] text-[var(--ms-teal)] flex items-center justify-center mb-4">
              <CheckCheck className="h-9 w-9" />
            </div>
            <h3 className="text-[17px] font-bold text-[var(--ms-ink)]">{emptyCopy.title}</h3>
            <p className="text-[13px] text-[var(--ms-ink-3)] mt-1.5 max-w-xs leading-relaxed">
              {emptyCopy.body}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile cards (< md) */}
            <div className="space-y-3 md:hidden">
              {items.map((item) => {
                const cash = isCashItem(item);
                const utrVal = item.utrNumber || item.utr || "";
                const periodLabel =
                  item.periodMonth && item.periodYear
                    ? `${MONTH_SHORT[(item.periodMonth - 1) % 12] || ""} ${item.periodYear}`
                    : "";
                const busy = review.isBusy && review.processingId === item.id;

                return (
                  <MobileCard key={item.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={item.tenantName || "Tenant"} size={40} />
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
                            {item.tenantName}
                          </div>
                          <div className="text-[12px] text-[var(--ms-ink-3)] truncate">
                            {item.roomBed || (item.roomNumber ? `Room ${item.roomNumber}` : "Room —")}
                            {periodLabel ? ` · ${periodLabel}` : ""}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <MoneyText
                          amount={item.amountClaimed ?? item.amount}
                          className="text-[16px] font-bold text-[var(--ms-ink)] tabular-nums block"
                        />
                        <div className="mt-1">
                          <StatusChip
                            label={cash ? "Cash handover" : "Direct UPI"}
                            tone={cash ? "success" : "teal"}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[var(--ms-surface-2)] border border-[var(--ms-border)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase tracking-wide text-[var(--ms-ink-3)] block">
                          {cash ? "Reference" : "UTR Number"}
                        </span>
                        <span className="font-mono font-semibold text-[var(--ms-ink)] truncate block">
                          {utrVal || "—"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {utrVal && !cash && (
                          <button
                            type="button"
                            onClick={() => handleCopyUtr(item.id, utrVal)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--ms-teal)] cursor-pointer"
                            aria-label="Copy UTR"
                          >
                            {copiedId === item.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedId === item.id ? "Copied" : "Copy"}</span>
                          </button>
                        )}
                        {item.screenshotUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewUrl(item.screenshotUrl || null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--ms-ink-2)] cursor-pointer"
                          >
                            <ImageIcon className="h-3 w-3" />
                            <span>Proof</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-[11px] text-[var(--ms-ink-3)] flex flex-wrap items-center justify-between gap-1">
                      <span>Submitted: {formatDateTime(item.submittedAt || item.submittedDate)}</span>
                    </div>

                    {tab === "pending_verification" && (
                      <CanAccess permission="account_view_dues">
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={review.isBusy || isOffline}
                            onClick={() => {
                              review.setRejectionReason("");
                              review.setRejectTarget(item);
                            }}
                            className="h-10 rounded-xl text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30"
                          >
                            <X className="h-3.5 w-3.5 mr-1" /> Reject
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={review.isBusy || isOffline}
                            onClick={() => review.setApproveConfirmTarget(item)}
                            className="h-10 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            {busy && review.isApproving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                            ) : (
                              <Check className="h-3.5 w-3.5 mr-1" />
                            )}
                            Approve
                          </Button>
                        </div>
                      </CanAccess>
                    )}

                    {tab === "success" && (
                      <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                        <span>Approved: {formatDateTime(item.approvedAt)}</span>
                        {item.reviewedBy && <span className="font-semibold">By {item.reviewedBy}</span>}
                      </div>
                    )}

                    {tab === "rejected" && (
                      <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300 space-y-0.5">
                        <div className="font-semibold">Reason: {item.rejectionReason || "Rejected"}</div>
                        <div>Rejected: {formatDateTime(item.rejectedAt)}</div>
                      </div>
                    )}
                  </MobileCard>
                );
              })}
            </div>

            {/* Desktop table (>= md) */}
            <div className="hidden md:block rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--ms-surface-2)] border-b border-[var(--ms-border)] text-[var(--ms-ink-2)] font-semibold">
                    <tr>
                      <th className="py-3 px-4">Tenant</th>
                      <th className="py-3 px-3">Mode</th>
                      <th className="py-3 px-3">Amount</th>
                      <th className="py-3 px-3">UTR / Reference</th>
                      <th className="py-3 px-3">Submitted</th>
                      <th className="py-3 px-4 text-right">
                        {tab === "pending_verification" ? "Actions" : tab === "success" ? "Approval Details" : "Rejection Reason"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ms-divider)]">
                    {items.map((item) => {
                      const cash = isCashItem(item);
                      const utrVal = item.utrNumber || item.utr || "";
                      const busy = review.isBusy && review.processingId === item.id;
                      return (
                        <tr key={item.id} className="hover:bg-[var(--ms-surface-2)]/50 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[var(--ms-ink)]">{item.tenantName}</div>
                            <div className="text-[11px] text-[var(--ms-ink-3)]">
                              {item.roomBed || (item.roomNumber ? `Room ${item.roomNumber}` : "—")}
                              {item.periodMonth && item.periodYear
                                ? ` · ${MONTH_SHORT[(item.periodMonth - 1) % 12] || ""} ${item.periodYear}`
                                : ""}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <StatusChip
                              label={cash ? "Cash handover" : "Direct UPI"}
                              tone={cash ? "success" : "teal"}
                            />
                          </td>
                          <td className="py-3 px-3">
                            <MoneyText
                              amount={item.amountClaimed ?? item.amount}
                              className="font-bold text-[var(--ms-ink)] tabular-nums"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[var(--ms-ink)]">{utrVal || "—"}</span>
                              {utrVal && !cash && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyUtr(item.id, utrVal)}
                                  className="text-[var(--ms-teal)] hover:opacity-80 cursor-pointer"
                                  aria-label="Copy UTR"
                                >
                                  {copiedId === item.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                </button>
                              )}
                              {item.screenshotUrl && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewUrl(item.screenshotUrl || null)}
                                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--ms-teal)] hover:underline ml-1 cursor-pointer"
                                >
                                  <ImageIcon className="h-3.5 w-3.5" /> Proof
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-[var(--ms-ink-3)]">
                            {formatDateTime(item.submittedAt || item.submittedDate)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {tab === "pending_verification" ? (
                              <div className="inline-flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={review.isBusy || isOffline}
                                  onClick={() => {
                                    review.setRejectionReason("");
                                    review.setRejectTarget(item);
                                  }}
                                  className="h-8 text-xs text-rose-600 border-rose-200"
                                >
                                  Reject
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={review.isBusy || isOffline}
                                  onClick={() => review.setApproveConfirmTarget(item)}
                                  className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                  {busy && review.isApproving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                                  Approve
                                </Button>
                              </div>
                            ) : tab === "success" ? (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                                <div>{formatDateTime(item.approvedAt)}</div>
                                {item.reviewedBy && <div className="font-semibold">By {item.reviewedBy}</div>}
                              </div>
                            ) : (
                              <div className="text-[11px] text-rose-700 dark:text-rose-300 max-w-xs ml-auto">
                                <div className="font-semibold">{item.rejectionReason || "Rejected"}</div>
                                <div>{formatDateTime(item.rejectedAt)}</div>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {query.data?.hasMore && (
              <div className="flex justify-center pt-2">
                <OutlineButton
                  onClick={() => setPage((p) => p + 1)}
                  disabled={query.isFetching}
                  className="px-6"
                >
                  {query.isFetching ? "Loading..." : "Load more"}
                </OutlineButton>
              </div>
            )}
          </>
        )}
      </div>

      {/* Confirm before Approve */}
      <ConfirmDialog
        open={Boolean(review.approveConfirmTarget)}
        onOpenChange={(open) => {
          if (!open) review.setApproveConfirmTarget(null);
        }}
        title="Approve payment?"
        description={
          review.approveConfirmTarget
            ? `Mark ₹${Number(review.approveConfirmTarget.amountClaimed ?? review.approveConfirmTarget.amount).toLocaleString("en-IN")} from ${review.approveConfirmTarget.tenantName} as verified and credit their rent register?`
            : ""
        }
        confirmLabel={review.isApproving ? "Approving..." : "Approve & Credit"}
        onConfirm={() => {
          if (review.approveConfirmTarget) {
            void review.approve(review.approveConfirmTarget);
          }
        }}
      />

      {/* Reject Reason Dialog */}
      <Dialog
        open={Boolean(review.rejectTarget)}
        onOpenChange={(open) => {
          if (!open) review.setRejectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base text-rose-600 flex items-center gap-2">
              <AlertCircle className="h-5 w-5" /> Reject Payment Proof
            </DialogTitle>
            <p className="text-xs text-[var(--ms-ink-3)] mt-1">
              Select or enter a reason. The tenant will see this reason in their app and WhatsApp alert.
            </p>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {STRINGS.rejectPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => review.setRejectionReason(preset)}
                  className="rounded-full border border-[var(--ms-border)] bg-[var(--ms-surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--ms-ink-2)] hover:border-[var(--ms-teal)] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
            <Textarea
              placeholder="Enter rejection reason..."
              value={review.rejectionReason}
              onChange={(e) => review.setRejectionReason(e.target.value)}
              rows={3}
              className="text-xs"
            />
          </div>

          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={() => review.setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={review.isRejecting}
              onClick={() => {
                if (review.rejectTarget) {
                  void review.reject(review.rejectTarget);
                }
              }}
            >
              {review.isRejecting ? "Rejecting..." : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Screenshot Lightbox */}
      <Dialog open={Boolean(previewUrl)} onOpenChange={(open) => !open && setPreviewUrl(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Payment Proof Screenshot</DialogTitle>
          </DialogHeader>
          {previewUrl && (
            <div className="space-y-3">
              <img
                src={previewUrl}
                alt="Payment screenshot"
                className="w-full max-h-[65vh] object-contain rounded-xl border border-[var(--ms-border)] bg-black/5"
              />
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ms-teal)] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open original
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageScaffold>
  );
}
