import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  IndianRupee,
  Plus,
  Receipt,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { CanAccessPage } from "@/components/PermissionGuard";
import { FeatureGuard } from "@/components/common/FeatureGuard";
import { useMonthlyOwnerKpis } from "@/hooks/usePropertyOwnerQueries";
import { getPaymentVerifications, getRentCollectionHistory } from "@/api/propertyOwner";
import { getPropertyFinanceSummary, listOps, type OpsRecord } from "@/api/ownerOps";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { MobileAppHeader } from "@/mobile/components/ui/MobileHeaders";
import { PageScaffold } from "@/mobile/components/ui/PageScaffold";
import { MonthPickerSheet, MONTH_PICKER_NAMES } from "@/mobile/components/ui/MonthPickerSheet";
import {
  Avatar,
  MobileCard,
  MoneyText,
  OutlineButton,
  SectionHeader,
  SegmentedTabs,
  SkeletonBlock,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState, MascotErrorState } from "@/mobile/components/ui/MascotStates";
import { formatDate, formatINR } from "@/lib/formatters";
import { Button } from "@/components/ui/button";

type FinanceTab = "income" | "expenses";

const STRINGS = {
  title: "Finance",
  approvalsTitle: "Payment Approvals",
  approvalsEmpty: "Nothing waiting to be verified",
  incomeHeroLabel: "Rent collected",
  expectedLabel: "Expected",
  paymentsListTitle: "Collected this month",
  viewAll: "View all",
  expensesHeroLabel: "Total expenses",
  netLabel: "Net (Income − Expenses)",
  addExpense: "Add expense",
  categoriesTitle: "Expenses by category",
};

const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  SALARY: "Staff Salary",
  RENT: "Property Rent",
  ELECTRICITY: "Electricity & Utilities",
  FOOD: "Food & Dining",
  MAINTENANCE: "Repairs & Maintenance",
  DEPOSIT_REFUND: "Deposit Refund",
  OTHERS: "Other Expenses",
};

function matchesMonthYear(rawDate: unknown, month: number, year: number): boolean {
  if (!rawDate) return false;
  const s = String(rawDate);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return false;
  return d.getMonth() + 1 === month && d.getFullYear() === year;
}

export default function Finance() {
  const navigate = useNavigate();
  const { selectedPgId, properties } = useApp();
  const { isOffline, lastUpdated } = useNetworkStatus();
  const now = new Date();

  const [tab, setTab] = useState<FinanceTab>("income");
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);

  const selectedPg = useMemo(
    () => (Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId) : null),
    [properties, selectedPgId],
  );

  const kpisQuery = useMonthlyOwnerKpis(selectedPgId, selectedMonth, selectedYear);

  const financeQuery = useQuery({
    queryKey: ["finance-summary", selectedPgId, selectedMonth, selectedYear, "monthly"],
    queryFn: () => getPropertyFinanceSummary(selectedPgId!, selectedMonth, selectedYear, "monthly"),
    enabled: Boolean(selectedPgId),
    staleTime: 60_000,
  });

  const verificationsQuery = useQuery({
    queryKey: ["payment-verifications", "finance-count", selectedPgId],
    queryFn: () =>
      getPaymentVerifications({
        status: "pending_verification",
        source: "manual",
        propertyId: selectedPgId || undefined,
        page: 1,
        limit: 1,
      }),
    enabled: Boolean(selectedPgId),
    staleTime: 30_000,
  });

  const historyQuery = useQuery({
    queryKey: ["rent-collection", "finance-month-history", selectedPgId, selectedMonth, selectedYear],
    queryFn: () =>
      getRentCollectionHistory(selectedPgId!, {
        periodMonth: selectedMonth,
        periodYear: selectedYear,
        limit: 20,
      }),
    enabled: Boolean(selectedPgId) && tab === "income",
    staleTime: 60_000,
  });

  const expensesQuery = useQuery({
    queryKey: ["ops", selectedPgId, "expense", "finance"],
    queryFn: () => listOps(selectedPgId!, "expense"),
    enabled: Boolean(selectedPgId) && tab === "expenses",
    staleTime: 60_000,
  });

  const collected = Number(
    kpisQuery.data?.headlineNumbers?.collected?.value ?? financeQuery.data?.collected ?? 0,
  );
  const pending = Number(
    kpisQuery.data?.headlineNumbers?.pendingThisMonth?.value ??
      financeQuery.data?.pending ??
      financeQuery.data?.pendingAmount ??
      0,
  );
  const expected = Math.max(0, collected + pending);
  const progressPct = expected > 0 ? Math.min(100, Math.round((collected / expected) * 100)) : 0;

  const actionUnverified =
    kpisQuery.data?.actionItems?.find((a) => a.id === "unverified_payments")?.count ?? 0;
  const pendingApprovalsCount =
    verificationsQuery.data?.counts?.pending ??
    verificationsQuery.data?.total ??
    actionUnverified;

  const monthPayments = useMemo(() => {
    const raw = historyQuery.data?.data ?? [];
    return Array.isArray(raw) ? raw : [];
  }, [historyQuery.data]);

  const monthExpenses = useMemo(() => {
    const all: OpsRecord[] = Array.isArray(expensesQuery.data) ? expensesQuery.data : [];
    return all.filter((e) => matchesMonthYear(e.expenseDate || e.createdAt, selectedMonth, selectedYear));
  }, [expensesQuery.data, selectedMonth, selectedYear]);

  const expensesTotal = useMemo(() => {
    if (tab === "expenses" && expensesQuery.isSuccess) {
      return monthExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    }
    return Number(financeQuery.data?.expenseTotal ?? 0);
  }, [tab, expensesQuery.isSuccess, monthExpenses, financeQuery.data?.expenseTotal]);

  const expensesByCategory = useMemo(() => {
    const map = new Map<string, { category: string; label: string; total: number; count: number }>();
    for (const item of monthExpenses) {
      const cat = String(item.category || "OTHERS").toUpperCase();
      const prev = map.get(cat) || {
        category: cat,
        label: EXPENSE_CATEGORY_LABELS[cat] || cat,
        total: 0,
        count: 0,
      };
      prev.total += Number(item.amount) || 0;
      prev.count += 1;
      map.set(cat, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [monthExpenses]);

  const netAmount = collected - expensesTotal;

  const handleRefresh = async () => {
    await Promise.allSettled([
      kpisQuery.refetch(),
      financeQuery.refetch(),
      verificationsQuery.refetch(),
      tab === "income" ? historyQuery.refetch() : expensesQuery.refetch(),
    ]);
  };

  const monthLabel = `${MONTH_PICKER_NAMES[selectedMonth - 1]} ${selectedYear}`;
  const isInitialLoading = financeQuery.isLoading && kpisQuery.isLoading;
  const hasSummaryError = financeQuery.isError && kpisQuery.isError;

  return (
    <CanAccessPage permission="account_view_dues">
      <PageScaffold
        isOffline={isOffline}
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        header={<MobileAppHeader title={STRINGS.title} />}
      >
        <div className="px-4 pt-4 pb-10 max-w-5xl mx-auto space-y-4">
          {/* Header Row: Title + Month Picker */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-[20px] font-bold text-[var(--ms-ink)] tracking-tight">
                {STRINGS.title}
              </h1>
              <p className="text-[12px] text-[var(--ms-ink-3)]">
                {selectedPg?.name || "Select a PG"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMonthPickerOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--ms-border)] bg-[var(--ms-card)] px-3.5 h-10 text-[13px] font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-teal)] cursor-pointer shadow-2xs"
            >
              <Calendar className="h-4 w-4 text-[var(--ms-teal)]" />
              <span>{monthLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[var(--ms-ink-3)]" />
            </button>
          </div>

          <SegmentedTabs
            tabs={[
              { id: "income" as const, label: "Income" },
              { id: "expenses" as const, label: "Expenses" },
            ]}
            value={tab}
            onChange={(next) => setTab(next)}
          />

          {!selectedPgId ? (
            <MobileCard className="p-6">
              <MascotEmptyState
                variant="empty"
                title="Select a PG"
                message="Pick a PG from the top bar to view monthly rent income and expenses."
              />
            </MobileCard>
          ) : isInitialLoading ? (
            <div className="space-y-3">
              <SkeletonBlock className="h-16 rounded-2xl" />
              <SkeletonBlock className="h-36 rounded-2xl" />
              <SkeletonBlock className="h-44 rounded-2xl" />
            </div>
          ) : hasSummaryError ? (
            <MobileCard className="p-4">
              <MascotErrorState
                title="Could not load finance data"
                message="Please check your connection and try again."
                onRetry={handleRefresh}
              />
            </MobileCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left column: Approvals + Hero */}
              <div className="lg:col-span-5 space-y-4">
                {/* Payment Approvals Shortcut Card */}
                <MobileCard
                  onClick={() => navigate("/payment-approvals")}
                  className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[var(--ms-teal)] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[var(--ms-ink)]">
                        {STRINGS.approvalsTitle}
                      </div>
                      <div className="text-[12px] text-[var(--ms-ink-3)] truncate">
                        {pendingApprovalsCount > 0
                          ? `${pendingApprovalsCount} waiting to be verified`
                          : STRINGS.approvalsEmpty}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {pendingApprovalsCount > 0 && (
                      <span className="rounded-full bg-amber-500 text-white px-2 py-0.5 text-[11px] font-bold tabular-nums">
                        {pendingApprovalsCount}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 text-[var(--ms-ink-3)]" />
                  </div>
                </MobileCard>

                {tab === "income" ? (
                  <div className="ms-header-gradient rounded-[20px] p-5 text-white shadow-md space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[12px] text-white/80 font-medium">
                          {STRINGS.incomeHeroLabel}
                        </div>
                        <div className="text-[30px] font-bold leading-tight tabular-nums mt-0.5">
                          {formatINR(collected)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[12px] text-white/80 font-medium">
                          {STRINGS.expectedLabel}
                        </div>
                        <div className="text-[18px] font-semibold tabular-nums mt-1">
                          {formatINR(expected)}
                        </div>
                      </div>
                    </div>

                    {expected > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-white transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-white/80 tabular-nums">
                          <span>{progressPct}% collected</span>
                          <span>Pending {formatINR(pending)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[20px] border border-[var(--ms-border)] bg-[var(--ms-card)] p-5 shadow-xs space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[12px] text-[var(--ms-ink-3)] font-medium">
                          {STRINGS.expensesHeroLabel}
                        </div>
                        <div className="text-[28px] font-bold text-[var(--ms-ink)] tabular-nums mt-0.5">
                          {formatINR(expensesTotal)}
                        </div>
                      </div>
                      <span className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <TrendingDown className="h-5 w-5" />
                      </span>
                    </div>

                    <div className="pt-3 border-t border-[var(--ms-divider)] flex items-center justify-between text-xs">
                      <span className="text-[var(--ms-ink-3)] flex items-center gap-1.5">
                        <TrendingUp className="h-3.5 w-3.5 text-[var(--ms-teal)]" />
                        {STRINGS.netLabel}
                      </span>
                      <span
                        className={`font-bold tabular-nums text-[14px] ${
                          netAmount >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {formatINR(netAmount)}
                      </span>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      onClick={() => navigate("/expenses")}
                      className="w-full h-10 rounded-xl bg-[var(--ms-brand-600)] hover:bg-[var(--ms-brand-700)] text-white font-semibold gap-1.5"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{STRINGS.addExpense}</span>
                    </Button>
                  </div>
                )}
              </div>

              {/* Right column: Month's Rent Payments (Income) OR Expenses by Category */}
              <div className="lg:col-span-7 space-y-3">
                {tab === "income" ? (
                  <>
                    <SectionHeader
                      title={STRINGS.paymentsListTitle}
                      actionLabel={STRINGS.viewAll}
                      onAction={() => navigate("/rent-payments/history")}
                    />
                    {historyQuery.isLoading ? (
                      <div className="space-y-2.5">
                        <SkeletonBlock className="h-16 rounded-2xl" />
                        <SkeletonBlock className="h-16 rounded-2xl" />
                      </div>
                    ) : historyQuery.isError ? (
                      <MobileCard className="p-4">
                        <MascotErrorState
                          title="Could not load rent payments"
                          message="Please retry to see this month's payments."
                          onRetry={() => void historyQuery.refetch()}
                        />
                      </MobileCard>
                    ) : monthPayments.length === 0 ? (
                      <MobileCard className="p-6">
                        <MascotEmptyState
                          variant="empty"
                          title={`No rent collected in ${MONTH_PICKER_NAMES[selectedMonth - 1]}`}
                          message="Payments recorded or approved for this month will appear here."
                        />
                      </MobileCard>
                    ) : (
                      <MobileCard className="p-0 overflow-hidden divide-y divide-[var(--ms-divider)]">
                        {monthPayments.map((tx: any, idx: number) => (
                          <button
                            key={tx.id || idx}
                            type="button"
                            onClick={() => navigate("/rent-payments/history")}
                            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--ms-surface-2)]/60 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar name={tx.tenantName || "Tenant"} size={38} />
                              <div className="min-w-0">
                                <div className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
                                  {tx.tenantName || "Tenant"}
                                </div>
                                <div className="text-[12px] text-[var(--ms-ink-3)] truncate">
                                  {tx.roomNumber ? `Room ${tx.roomNumber} · ` : ""}
                                  {formatDate(tx.paidAt || tx.paymentDate || tx.createdAt)}
                                </div>
                              </div>
                            </div>
                            <MoneyText
                              amount={tx.amountPaid ?? tx.amount ?? 0}
                              className="text-[14px] font-semibold text-[var(--ms-success)] tabular-nums shrink-0"
                            />
                          </button>
                        ))}
                      </MobileCard>
                    )}
                  </>
                ) : (
                  <FeatureGuard feature="expense_tracking">
                    <SectionHeader
                      title={STRINGS.categoriesTitle}
                      actionLabel="All expenses"
                      onAction={() => navigate("/expenses")}
                    />
                    {expensesQuery.isLoading ? (
                      <div className="space-y-2.5">
                        <SkeletonBlock className="h-16 rounded-2xl" />
                        <SkeletonBlock className="h-16 rounded-2xl" />
                      </div>
                    ) : expensesQuery.isError ? (
                      <MobileCard className="p-4">
                        <MascotErrorState
                          title="Could not load expenses"
                          message="Please retry to load monthly expenses."
                          onRetry={() => void expensesQuery.refetch()}
                        />
                      </MobileCard>
                    ) : expensesByCategory.length === 0 ? (
                      <MobileCard className="p-6">
                        <MascotEmptyState
                          variant="empty"
                          title={`No expenses in ${MONTH_PICKER_NAMES[selectedMonth - 1]}`}
                          message="Record bills, salaries, and maintenance costs on the Expenses page."
                        />
                        <div className="mt-4 flex justify-center">
                          <OutlineButton onClick={() => navigate("/expenses")}>
                            <Plus className="h-4 w-4 mr-1" /> {STRINGS.addExpense}
                          </OutlineButton>
                        </div>
                      </MobileCard>
                    ) : (
                      <MobileCard className="p-0 overflow-hidden divide-y divide-[var(--ms-divider)]">
                        {expensesByCategory.map((cat) => (
                          <button
                            key={cat.category}
                            type="button"
                            onClick={() => navigate("/expenses")}
                            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--ms-surface-2)]/60 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="h-9 w-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                <Receipt className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
                                  {cat.label}
                                </div>
                                <div className="text-[12px] text-[var(--ms-ink-3)]">
                                  {cat.count} {cat.count === 1 ? "entry" : "entries"}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <MoneyText
                                amount={cat.total}
                                className="text-[14px] font-semibold text-[var(--ms-ink)] tabular-nums"
                              />
                              <ChevronRight className="h-4 w-4 text-[var(--ms-ink-3)]" />
                            </div>
                          </button>
                        ))}
                      </MobileCard>
                    )}
                  </FeatureGuard>
                )}
              </div>
            </div>
          )}
        </div>

        <MonthPickerSheet
          open={monthPickerOpen}
          onClose={() => setMonthPickerOpen(false)}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          onSelect={(m, y) => {
            setSelectedMonth(m);
            setSelectedYear(y);
          }}
        />
      </PageScaffold>
    </CanAccessPage>
  );
}
