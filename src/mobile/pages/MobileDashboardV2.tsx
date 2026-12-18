import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { getPropertyInquiries, type PropertyInquiryItem } from "@/api/propertyOwner";
import { getPropertyFinanceSummary } from "@/api/ownerOps";
import {
  AlertCircle,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Crown,
  DoorOpen,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  IndianRupee,
  Info,
  Megaphone,
  MessageCircle,
  MessageSquareWarning,
  MoreHorizontal,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useMonthlyOwnerKpis, usePropertySetupStatus } from "@/hooks/usePropertyOwnerQueries";
import { usePropertySummary } from "@/mobile/hooks/usePropertySummary";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { useSupportLinks } from "@/hooks/useSupportLinks";
import { openExternalUrl } from "@/config/links";
import { AccountManagerSheet } from "@/components/common/AccountManagerSheet";
import { SetupChecklistCard } from "@/components/dashboard/SetupChecklistCard";
import { OwnerSupportCommunityCards } from "@/components/dashboard/OwnerSupportCommunityCards";
import { CreditsCard } from "@/mobile/components/ui/CreditsCard";
import { formatCount, formatINR } from "@/mobile/utils/formatters";
import { formatKycChip, formatPlanBedChip, formatRentAgreementChip } from "@/mobile/utils/headerChips";
import { NAV_REGISTRY, searchNavRegistry } from "@/mobile/navRegistry";
import { tokens, type IconTone } from "@/mobile/tokens";
import { MobileAppHeader } from "@/mobile/components/ui/MobileHeaders";
import { PageScaffold } from "@/mobile/components/ui/PageScaffold";
import { MonthSelector } from "@/components/common/MonthSelector";
import {
  BottomSheet,
  IconTile,
  ListRow,
  MobileCard,
  MoneyText,
  OccupancyRing,
  OutlineButton,
  PrimaryButton,
  SectionHeader,
  SegmentedChips,
  SkeletonBlock,
  StatTile,
  StatTileGrid,
  StatusChip,
} from "@/mobile/components/ui/Primitives";
import { MascotErrorState } from "@/mobile/components/ui/MascotStates";
import { toast } from "@/components/ui/use-toast";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function MobileDashboardV2() {
  const navigate = useNavigate();
  const { properties, selectedPgId } = useApp();
  const entitlements = useEntitlements();
  const { isOffline, lastUpdated } = useNetworkStatus();
  const { summary, tenants, isLoading, isError, refetchAll } = usePropertySummary(selectedPgId);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [periodType, setPeriodType] = useState<"monthly" | "yearly">("monthly");
  const kpis = useMonthlyOwnerKpis(selectedPgId, selectedMonth, selectedYear);
  const setupQuery = usePropertySetupStatus(selectedPgId);
  const financeQuery = useQuery({
    queryKey: ["propertyFinanceSummary", selectedPgId, selectedMonth, selectedYear, periodType],
    queryFn: () => getPropertyFinanceSummary(selectedPgId!, selectedMonth, selectedYear, periodType),
    enabled: Boolean(selectedPgId),
    staleTime: 30_000,
  });

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [moreActionsOpen, setMoreActionsOpen] = useState(false);
  const [countInfoOpen, setCountInfoOpen] = useState(false);
  const [inquiriesOpen, setInquiriesOpen] = useState(false);
  const [managerSheetOpen, setManagerSheetOpen] = useState(false);
  const {
    manager,
    hasManager,
    whatsappCommunityUrl,
    helpCenterUrl,
    hasSeenAutoSheet,
    markAutoSheetSeen,
  } = useSupportLinks();

  useEffect(() => {
    if (hasManager && !hasSeenAutoSheet && !isOffline) {
      markAutoSheetSeen();
      setManagerSheetOpen(true);
    }
  }, [hasManager, hasSeenAutoSheet, isOffline, markAutoSheetSeen]);
  const [inquiries, setInquiries] = useState<PropertyInquiryItem[]>([]);
  const [contactedIds, setContactedIds] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem("pgease_contacted_inquiries") || "{}") || {};
    } catch {
      return {};
    }
  });
  const toggleInquiryContacted = (id: string) => {
    setContactedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem("pgease_contacted_inquiries", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (!selectedPgId) {
      setInquiries([]);
      return;
    }
    getPropertyInquiries(selectedPgId)
      .then((res) => setInquiries(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setInquiries([]));
  }, [selectedPgId]);

  const list = Array.isArray(properties) ? properties : [];
  const headline = kpis.data?.headlineNumbers;

  const monthlyRevenue = headline?.collected?.value ?? summary.collectedThisMonth;
  const moveIns = headline?.moveIns?.count ?? 0;
  const moveOuts = headline?.moveOuts?.count ?? 0;

  const kycCredits = summary.kycCredits;
  const kycAgrCredits = summary.kycAgreementCredits;
  const isLowKyc = kycCredits !== undefined && kycCredits <= tokens.lowCreditsThreshold;
  const isLowAgr = kycAgrCredits !== undefined && kycAgrCredits <= tokens.lowCreditsThreshold;

  const guardOnline = (actionName: string, fn: () => void) => {
    if (isOffline) {
      toast({
        title: "You're offline",
        description: `Connect to the internet to ${actionName}.`,
      });
      return;
    }
    fn();
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return NAV_REGISTRY.slice(0, 8);
    return searchNavRegistry(q);
  }, [searchQuery]);

  const matchingTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return tenants
      .filter(
        (t) =>
          String(t.name ?? "").toLowerCase().includes(q) ||
          String((t as any).roomNumber ?? "").toLowerCase().includes(q) ||
          String((t as any).phone ?? "").includes(q),
      )
      .slice(0, 5);
  }, [searchQuery, tenants]);

  const quickActions: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    tone: IconTone;
    to: string;
    requiresOnline?: boolean;
    dataTour?: string;
  }> = [
    { id: "add-tenant", label: "Add Tenant", icon: <UserPlus className="h-5 w-5" />, tone: "teal", to: "/tenants/add", requiresOnline: true },
    { id: "announcement", label: "Announcement", icon: <Megaphone className="h-5 w-5" />, tone: "violet", to: "/my-pgs/notices" },
    { id: "due-reminder", label: "Due Reminder", icon: <Clock className="h-5 w-5" />, tone: "amber", to: "/rent-payments/dues" },
    { id: "collect-rent", label: "Collect Rent", icon: <IndianRupee className="h-5 w-5" />, tone: "green", to: "/rent-payments" },
    { id: "food-menu", label: "Food Menu", icon: <UtensilsCrossed className="h-5 w-5" />, tone: "orange", to: "/food" },
    { id: "add-staff", label: "Add Staff", icon: <Users className="h-5 w-5" />, tone: "blue", to: "/team/add-staff", requiresOnline: true },
  ];

  const desktopDropdownExtras: Array<{
    label: string;
    subtitle: string;
    to: string;
    tone: IconTone;
    icon: React.ReactNode;
  }> = [
    { label: "Record rent payment", subtitle: "Cash / UPI / Bank Transfer", to: "/rent-payments", tone: "green", icon: <IndianRupee className="h-5 w-5" /> },
    { label: "PG Layout & Beds", subtitle: "Blocks, floors & bed grid", to: "/my-pgs/structure", tone: "teal", icon: <BedDouble className="h-5 w-5" /> },
    { label: "Verify KYC", subtitle: "Aadhaar e-KYC & agreements", to: "/tenants/kyc", tone: "amber", icon: <ShieldCheck className="h-5 w-5" /> },
    { label: "View complaints", subtitle: "Open maintenance tickets", to: "/complaints", tone: "red", icon: <MessageSquareWarning className="h-5 w-5" /> },
    { label: "Plans & Billing", subtitle: "Plan, credits & invoices", to: "/plans", tone: "indigo", icon: <Crown className="h-5 w-5" /> },
  ];

  const alertCards: Array<{
    id: string;
    count: number;
    label: string;
    helper: string;
    tone: IconTone;
    borderClass: string;
    bgClass: string;
    icon: React.ReactNode;
    to: string;
    rightBadge?: string;
  }> = [];

  if (summary.kycPendingTenants > 0) {
    alertCards.push({
      id: "kyc",
      count: summary.kycPendingTenants,
      label: "Pending KYC",
      helper: "Tap to review & verify resident Aadhaar KYC",
      tone: "amber",
      borderClass: "border-l-4 border-l-[var(--ms-pending-icon)] border-[var(--ms-pending-border)]",
      bgClass: "bg-[var(--ms-pending-bg)]/45",
      icon: <ShieldCheck className="h-5 w-5" />,
      to: "/tenants?kyc=pending",
      rightBadge: "Send reminder",
    });
  }
  if (summary.totalOpenTickets > 0) {
    alertCards.push({
      id: "tickets",
      count: summary.totalOpenTickets,
      label: "Open Tickets",
      helper: "Tenant complaints awaiting resolution",
      tone: "red",
      borderClass: "border-l-4 border-l-[var(--ms-error-icon)] border-[var(--ms-error-border)]",
      bgClass: "bg-[var(--ms-error-bg)]/45",
      icon: <AlertCircle className="h-5 w-5" />,
      to: "/complaints",
      rightBadge: "Review",
    });
  }
  if (summary.unpaidTenantsCount > 0) {
    const overdueTotal = Number(financeQuery.data?.pending ?? financeQuery.data?.pendingAmount ?? 0);
    alertCards.push({
      id: "dues",
      count: summary.unpaidTenantsCount,
      label: "Rent Overdue / Due",
      helper: "Residents with pending rent this month",
      tone: "red",
      borderClass: "border-l-4 border-l-[var(--ms-error-icon)] border-[var(--ms-error-border)]",
      bgClass: "bg-[var(--ms-error-bg)]/45",
      icon: <IndianRupee className="h-5 w-5" />,
      to: "/rent-payments/dues",
      rightBadge: overdueTotal > 0 ? formatINR(overdueTotal) : "Remind",
    });
  }
  const unverifiedPaymentsCount = Number(
    kpis.data?.actionItems?.find((a) => a.id === "unverified_payments")?.count ?? 0,
  );
  if (unverifiedPaymentsCount > 0) {
    alertCards.push({
      id: "unverified_payments",
      count: unverifiedPaymentsCount,
      label: "Payments to Verify",
      helper: "Manual UTR proofs waiting for approval",
      tone: "amber",
      borderClass: "border-l-4 border-l-[var(--ms-pending-icon)] border-[var(--ms-pending-border)]",
      bgClass: "bg-[var(--ms-pending-bg)]/45",
      icon: <IndianRupee className="h-5 w-5" />,
      to: "/rent-payments?tab=review",
      rightBadge: "Verify",
    });
  }
  const tenantsWithoutAppCount = Array.isArray(tenants)
    ? tenants.filter(
        (t: any) =>
          t.appInstalled === false ||
          t.hasAppAccount === false ||
          (!t.lastLoginAt && !t.fcmToken && !t.appInstalled),
      ).length
    : 0;
  if (tenantsWithoutAppCount > 0) {
    alertCards.push({
      id: "tenants_without_app",
      count: tenantsWithoutAppCount,
      label: tenantsWithoutAppCount === 1 ? "Tenant Without App" : "Tenants Without App",
      helper: "Invite residents so payments stay in sync",
      tone: "indigo",
      borderClass: "border-l-4 border-l-[#008080] border-[var(--ms-border)]",
      bgClass: "bg-[#008080]/5",
      icon: <Users className="h-5 w-5" />,
      to: "/tenants",
      rightBadge: "Invite",
    });
  }
  const setupSteps = Array.isArray(setupQuery.data?.steps) ? setupQuery.data.steps : [];
  const inventoryIncomplete = setupSteps.some(
    (s: any) => !s.done && String(s.id || s.title || "").toLowerCase().includes("inventor"),
  );
  if (inventoryIncomplete && summary.totalRooms > 0) {
    alertCards.push({
      id: "rooms_inventory",
      count: summary.totalRooms,
      label: "Rooms Without Inventory",
      helper: "Assign room furniture & appliance checklists",
      tone: "amber",
      borderClass: "border-l-4 border-l-[var(--ms-pending-icon)] border-[var(--ms-pending-border)]",
      bgClass: "bg-[var(--ms-pending-bg)]/35",
      icon: <DoorOpen className="h-5 w-5" />,
      to: "/inventory",
      rightBadge: "Add",
    });
  }
  const selectedPgObj = Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId) : null;
  const listingIncomplete =
    Boolean(selectedPgId) &&
    (setupSteps.some(
      (s: any) => !s.done && String(s.id || s.title || "").toLowerCase().includes("list"),
    ) ||
      (selectedPgObj && (selectedPgObj as any).isPublicListed === false));
  if (listingIncomplete) {
    alertCards.push({
      id: "listing_incomplete",
      count: 1,
      label: "Listing Incomplete",
      helper: "Publish your PG on PG Ease search to get leads",
      tone: "teal",
      borderClass: "border-l-4 border-l-[#008080] border-[var(--ms-border)]",
      bgClass: "bg-[#008080]/5",
      icon: <Building2 className="h-5 w-5" />,
      to: "/public-listing",
      rightBadge: "Complete",
    });
  }

  return (
    <PageScaffold
      isOffline={isOffline}
      lastUpdated={lastUpdated}
      onRefresh={() => Promise.all([refetchAll(), kpis.refetch(), financeQuery.refetch()])}
      header={<MobileAppHeader />}
    >
      <div className="ms-header-gradient px-4 pt-1 pb-7">
        <div className="flex flex-col gap-1.5">
          {(() => {
            const planBeds = Math.max(0, Math.floor(Number(entitlements.maxBeds || entitlements.bedsUsage?.max || 0) || 0));
            const bedsInUse = Math.max(0, Math.floor(Number(entitlements.totalBedsCreated || summary.totalBeds || 0) || 0));
            const overLimit = planBeds > 0 && bedsInUse > planBeds;
            const overBy = overLimit ? bedsInUse - planBeds : 0;
            const days = Math.max(0, Number(entitlements.daysLeft ?? entitlements.daysRemaining ?? 0));
            const state = entitlements.planState ?? "";
            const pct = planBeds > 0 ? Math.min(100, Math.round((bedsInUse / planBeds) * 100)) : 0;

            const title = entitlements.isLoading
              ? "Plan"
              : state === "none"
                ? "Plan required"
                : state === "expired"
                  ? "Plan expired · Renew"
                  : state === "trial"
                    ? `Trial · ${days}d left`
                    : "Plan";
            const ctaLabel = state === "expired" ? "Renew" : state === "none" ? "Choose" : "Add beds";

            return (
              <div
                role="button"
                tabIndex={0}
                onClick={() => navigate("/plans")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate("/plans");
                  }
                }}
                className={cn(
                  "flex items-center gap-2.5 h-11 w-full rounded-xl px-3 border transition-colors cursor-pointer active:scale-[0.99]",
                  overLimit || state === "expired"
                    ? "bg-amber-50/95 border-amber-300/90 text-amber-950"
                    : "bg-white/15 border-white/25 text-white",
                )}
              >
                <Crown
                  className={cn(
                    "h-4 w-4 shrink-0",
                    overLimit || state === "expired" ? "text-amber-600" : "text-amber-300",
                  )}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11.5px] leading-tight">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold truncate">{title}</span>
                      {planBeds > 0 && !entitlements.isLoading && (
                        <span className="tabular-nums opacity-85 whitespace-nowrap">
                          {bedsInUse} / {planBeds} beds
                        </span>
                      )}
                    </div>
                    {overLimit && (
                      <span className="shrink-0 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 whitespace-nowrap">
                        {overBy} over plan
                      </span>
                    )}
                  </div>
                  {planBeds > 0 && !entitlements.isLoading && (
                    <div
                      className={cn(
                        "mt-1 h-1.5 w-full rounded-full overflow-hidden",
                        overLimit || state === "expired" ? "bg-amber-200/80" : "bg-white/20",
                      )}
                    >
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          overLimit ? "bg-amber-500" : state === "expired" ? "bg-rose-500" : "bg-emerald-300",
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap",
                    overLimit || state === "expired"
                      ? "bg-amber-600 text-white"
                      : "bg-white text-[#006B6B]",
                  )}
                >
                  {ctaLabel}
                </span>
              </div>
            );
          })()}
          <CreditsCard
            compact
            kycCredits={kycCredits}
            kycAgreementCredits={kycAgrCredits}
            className="mt-1"
          />
        </div>
      </div>
      <div className="px-4 -mt-4 space-y-5">
        {isError ? (
          <MobileCard>
            <MascotErrorState onRetry={() => void refetchAll()} />
          </MobileCard>
        ) : (
          <>
            {/* Occupancy Hero Card — Consistent Bed & Resident Definitions (C6.4) */}
            <MobileCard className="space-y-4">
              {isLoading ? (
                <div className="space-y-3">
                  <SkeletonBlock className="h-16 w-full" />
                  <SkeletonBlock className="h-3 w-full" />
                  <SkeletonBlock className="h-10 w-full" />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--ms-ink-3)]">
                        <span>Occupied Beds</span>
                        {summary.totalTenants !== summary.occupiedBeds && (
                          <button
                            type="button"
                            onClick={() => setCountInfoOpen(true)}
                            className="inline-flex items-center text-[var(--ms-brand-text)] cursor-pointer"
                            aria-label="Why occupied beds and residents differ"
                          >
                            <Info className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[32px] font-semibold leading-tight text-[var(--ms-ink)] tabular-nums">
                          {formatCount(summary.occupiedBeds)}
                        </span>
                        <span className="text-[21px] font-semibold text-[var(--ms-ink-2)] tabular-nums">
                          / {formatCount(summary.totalBeds)} beds
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--ms-ink-3)]">
                        Occupied {formatCount(summary.occupiedBeds)} · Vacant {formatCount(Math.max(0, summary.totalBeds - summary.occupiedBeds))} · {formatCount(summary.totalTenants)} residents
                      </div>
                    </div>
                    <OccupancyRing pct={summary.occupancyPct} />
                  </div>

                  {/* Progress Bar */}
                  <div className="h-2.5 w-full rounded-full bg-[var(--ms-brand-50)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--ms-brand-600)] transition-all duration-500"
                      style={{ width: `${Math.min(100, summary.occupancyPct)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[var(--ms-brand-600)]" />
                        <div>
                          <div className="text-[14px] font-semibold leading-none tabular-nums">
                            {formatCount(summary.occupiedBeds)}
                          </div>
                          <div className="text-[11px] text-[var(--ms-ink-3)]">Occupied</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[var(--ms-brand-100)]" />
                        <div>
                          <div className="text-[14px] font-semibold leading-none tabular-nums">
                            {formatCount(summary.vacantBeds)}
                          </div>
                          <div className="text-[11px] text-[var(--ms-ink-3)]">Vacant</div>
                        </div>
                      </div>
                    </div>

                    <PrimaryButton
                      type="button"
                      onClick={() => guardOnline("add a tenant", () => navigate("/tenants/add"))}
                      className="rounded-full px-4 h-11 min-h-[44px] text-[13px]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Tenant</span>
                    </PrimaryButton>
                  </div>
                </>
              )}
            </MobileCard>

            {/* Search Actions Bar */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="w-full ms-tile px-4 h-12 flex items-center gap-3 text-left text-[13px] text-[var(--ms-placeholder)] cursor-pointer"
            >
              <Search className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
              <span className="truncate">Search actions (rent, tenant, menu…)</span>
            </button>

            {/* Monthly Overview */}
            <section className="space-y-3">
              <div data-tour="owner-money-card">
                <SectionHeader
                  title={
                    periodType === "yearly"
                      ? `Yearly Overview · ${selectedYear}`
                      : `Monthly Overview · ${MONTHS[selectedMonth - 1].slice(0, 3)} ${selectedYear}`
                  }
                  actionLabel="View Reports"
                  onAction={() => navigate("/reports")}
                />
              </div>

              <SetupChecklistCard propertyId={selectedPgId} />

              <div className="flex flex-wrap items-center justify-between gap-2">
                {periodType === "monthly" ? (
                  <MonthSelector
                    month={selectedMonth}
                    year={selectedYear}
                    onChange={(m, y) => {
                      setSelectedMonth(m);
                      setSelectedYear(y);
                    }}
                  />
                ) : (
                  <div className="inline-flex items-center rounded-xl border border-border bg-card shadow-2xs h-9 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setSelectedYear((y) => y - 1)}
                      aria-label="Previous year"
                      className="flex h-full w-8 items-center justify-center text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer text-xs font-bold"
                    >
                      ‹
                    </button>
                    <span className="px-2.5 text-xs font-semibold text-foreground tabular-nums">
                      {selectedYear}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedYear((y) => y + 1)}
                      aria-label="Next year"
                      className="flex h-full w-8 items-center justify-center text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer text-xs font-bold"
                    >
                      ›
                    </button>
                  </div>
                )}

                <SegmentedChips
                  value={periodType}
                  onChange={(id) => setPeriodType(id as "monthly" | "yearly")}
                  options={[
                    { id: "monthly", label: "Monthly" },
                    { id: "yearly", label: "Yearly" },
                  ]}
                />
              </div>

              {/* R7-14: Colourful quick-stat chips & collection progress bar */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/tenants")}
                  className="rounded-2xl bg-[var(--ms-tone-emerald-bg)] text-[var(--ms-tone-emerald-fg)] p-2.5 text-left active:scale-95 transition-transform cursor-pointer"
                >
                  <p className="text-[10.5px] font-medium opacity-85 truncate">Move-ins</p>
                  <p className="text-[16px] font-semibold tabular-nums mt-0.5">{moveIns}</p>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/tenants")}
                  className="rounded-2xl bg-[var(--ms-tone-amber-bg)] text-[var(--ms-tone-amber-fg)] p-2.5 text-left active:scale-95 transition-transform cursor-pointer"
                >
                  <p className="text-[10.5px] font-medium opacity-85 truncate">Move-outs</p>
                  <p className="text-[16px] font-semibold tabular-nums mt-0.5">{moveOuts}</p>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/finance")}
                  className="rounded-2xl bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)] p-2.5 flex flex-col justify-between text-left active:scale-95 transition-transform cursor-pointer"
                >
                  <p className="text-[10.5px] font-medium opacity-85 truncate">Finance</p>
                  <p className="text-[12px] font-semibold mt-1">View →</p>
                </button>
                <button
                  type="button"
                  data-tour="owner-approvals"
                  onClick={() => navigate("/payment-approvals")}
                  className="rounded-2xl bg-[var(--ms-tone-indigo-bg)] text-[var(--ms-tone-indigo-fg)] p-2.5 flex flex-col justify-between text-left active:scale-95 transition-transform cursor-pointer"
                >
                  <p className="text-[10.5px] font-medium opacity-85 truncate">Approvals</p>
                  <p className="text-[12px] font-semibold mt-1">Review →</p>
                </button>
              </div>

              {(() => {
                const col = Number(financeQuery.data?.collected ?? monthlyRevenue ?? 0);
                const pen = Number(financeQuery.data?.pending ?? financeQuery.data?.pendingAmount ?? 0);
                const exp = col + pen;
                const pct = exp > 0 ? Math.min(100, Math.round((col / exp) * 100)) : 0;
                return exp > 0 ? (
                  <MobileCard className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[var(--ms-ink-2)]">Collected vs Expected</span>
                      <span className="font-semibold text-[var(--ms-brand-text)] tabular-nums">{pct}% collected</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[var(--ms-brand-50)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--ms-brand-600)] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </MobileCard>
                ) : null;
              })()}

              {financeQuery.isLoading ? (
                <div className="grid grid-cols-2 gap-3">
                  <SkeletonBlock className="h-24 rounded-2xl" />
                  <SkeletonBlock className="h-24 rounded-2xl" />
                  <SkeletonBlock className="h-24 rounded-2xl" />
                  <SkeletonBlock className="h-24 rounded-2xl" />
                </div>
              ) : financeQuery.isError ? (
                <MobileCard className="p-4 flex items-center justify-between gap-3">
                  <div className="text-[13px] text-[var(--ms-ink-2)]">Could not load financial summary (—)</div>
                  <OutlineButton type="button" onClick={() => void financeQuery.refetch()} className="h-9 px-3 text-[12px]">
                    Retry
                  </OutlineButton>
                </MobileCard>
              ) : (
                <StatTileGrid cols={2}>
                  <StatTile
                    tone="green"
                    icon={<IndianRupee className="h-5 w-5" />}
                    value={<MoneyText amount={financeQuery.data?.collected ?? monthlyRevenue} />}
                    label="Collected"
                    onClick={() => navigate("/rent-payments")}
                  />
                  <StatTile
                    tone="amber"
                    icon={<Clock className="h-5 w-5" />}
                    value={<MoneyText amount={financeQuery.data?.pending ?? financeQuery.data?.pendingAmount ?? 0} />}
                    label="Pending"
                    onClick={() => navigate("/rent-payments/dues")}
                  />
                  <StatTile
                    tone="teal"
                    icon={<ShieldCheck className="h-5 w-5" />}
                    value={<MoneyText amount={financeQuery.data?.securityDepositHeld ?? 0} />}
                    label="Security deposit held"
                    onClick={() => navigate("/rent-payments")}
                  />
                  <StatTile
                    tone="indigo"
                    icon={<Coins className="h-5 w-5" />}
                    value={
                      <MoneyText
                        amount={
                          (financeQuery.data?.collected ?? monthlyRevenue) +
                          (financeQuery.data?.pending ?? financeQuery.data?.pendingAmount ?? 0)
                        }
                      />
                    }
                    label="Expected rent"
                    onClick={() => navigate("/finance")}
                  />
                  <StatTile
                    tone="blue"
                    icon={<MessageSquareWarning className="h-5 w-5" />}
                    value={formatCount(summary.totalOpenTickets)}
                    label="Complaints"
                    onClick={() => navigate("/complaints")}
                  />
                </StatTileGrid>
              )}
            </section>

            {/* Property Details */}
            <section className="space-y-3">
              <SectionHeader
                title="Property Details"
                actionLabel="Manage PG"
                onAction={() => navigate("/my-pgs")}
              />
              <div className="grid grid-cols-2 gap-3">
                <StatTile
                  tone="indigo"
                  icon={<DoorOpen className="h-5 w-5" />}
                  value={formatCount(summary.totalRooms)}
                  label="Total Rooms"
                  onClick={() => navigate("/my-pgs/structure")}
                />
                <StatTile
                  tone="blue"
                  icon={<BedDouble className="h-5 w-5" />}
                  value={formatCount(summary.vacantBeds)}
                  label="Vacant Beds"
                  onClick={() => navigate("/my-pgs/structure")}
                />
                <StatTile
                  tone="teal"
                  icon={<Users className="h-5 w-5" />}
                  value={formatCount(summary.occupiedBeds)}
                  label="Occupied Beds"
                  onClick={() => navigate("/tenants")}
                />
                <StatTile
                  tone="sky"
                  icon={<Building2 className="h-5 w-5" />}
                  value={formatCount(summary.totalBeds)}
                  label="Total Beds"
                  onClick={() => navigate("/my-pgs/structure")}
                />
              </div>
              <OutlineButton type="button" onClick={() => navigate("/my-pgs")} className="w-full">
                <Building2 className="h-4 w-4" />
                <span>View Full Property Details</span>
              </OutlineButton>
            </section>

            {/* Quick Actions (3x2 Grid + More) */}
            <section className="space-y-3">
              <SectionHeader
                title="Quick Actions"
                actionLabel="More"
                onAction={() => setMoreActionsOpen(true)}
              />
              <div className="grid grid-cols-3 gap-2.5">
                {quickActions.map((qa) => (
                  <button
                    key={qa.id}
                    type="button"
                    data-tour={qa.dataTour}
                    onClick={() =>
                      qa.requiresOnline ? guardOnline(qa.label.toLowerCase(), () => navigate(qa.to)) : navigate(qa.to)
                    }
                    className="ms-tile p-3 flex flex-col items-center justify-center text-center gap-2 min-h-[96px] active:scale-[0.97] transition-transform cursor-pointer"
                  >
                    <IconTile icon={qa.icon} tone={qa.tone} size="md" />
                    <span className="text-[12px] font-medium text-[var(--ms-ink)] leading-tight line-clamp-2">
                      {qa.label}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Download Reports */}
            <section className="space-y-3">
              <SectionHeader title="Download Reports" />
              <div className="flex gap-3 overflow-x-auto ms-no-scrollbar pb-1">
                {[
                  { title: "Excel Export", sub: "All tenant data", tone: "green" as IconTone, icon: <FileSpreadsheet className="h-5 w-5" />, to: "/reports/export" },
                  { title: "PDF Report", sub: "Formatted report", tone: "red" as IconTone, icon: <FileText className="h-5 w-5" />, to: "/reports" },
                  { title: "Monthly Report", sub: "Summary & stats", tone: "blue" as IconTone, icon: <TrendingUp className="h-5 w-5" />, to: "/reports/payments" },
                ].map((rep) => (
                  <button
                    key={rep.title}
                    type="button"
                    onClick={() => navigate(rep.to)}
                    className="ms-tile shrink-0 w-[142px] p-3.5 text-left flex flex-col gap-2 active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <IconTile icon={rep.icon} tone={rep.tone} size="md" className="h-9 w-9" />
                    <div>
                      <div className="text-[13px] font-semibold text-[var(--ms-ink)]">{rep.title}</div>
                      <div className="text-[11px] text-[var(--ms-ink-3)]">{rep.sub}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Pending Tasks — Horizontal Carousel (12e) */}
            <section className="space-y-2.5">
              <SectionHeader
                title="Pending Tasks"
                actionLabel={alertCards.length > 0 ? "View all" : undefined}
                onAction={alertCards.length > 0 ? () => navigate(alertCards[0].to) : undefined}
              />
              {alertCards.length === 0 ? (
                <div className="ms-tile p-3.5 flex items-center gap-3 border-l-4 border-l-[var(--ms-success-icon)] bg-[var(--ms-success-bg)]/45">
                  <IconTile icon={<CheckCircle2 className="h-5 w-5" />} tone="green" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold text-[var(--ms-ink)]">All clear</div>
                    <div className="text-[12px] text-[var(--ms-ink-3)]">No pending KYC, complaints, or overdue rent.</div>
                  </div>
                </div>
              ) : (
                <div className="flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pb-1 ms-no-scrollbar">
                  {alertCards.map((a) => {
                    const ctaText = a.id.includes("kyc")
                      ? "Verify"
                      : a.id.includes("unverified") || a.id.includes("approval")
                        ? "Review"
                        : a.id.includes("complaint") || a.id.includes("ticket")
                          ? "Resolve"
                          : a.id.includes("rent") || a.id.includes("due")
                            ? "Remind"
                            : a.id.includes("without_app")
                              ? "Invite"
                              : a.id.includes("inventory")
                                ? "Add"
                                : a.id.includes("listing")
                                  ? "Complete"
                                  : "Open";
                    return (
                      <div
                        key={a.id}
                        className={`ms-tile min-w-[276px] max-w-[310px] shrink-0 snap-start p-3.5 flex items-center justify-between gap-3 ${a.borderClass} ${a.bgClass}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <IconTile icon={a.icon} tone={a.tone} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="text-[13.5px] font-semibold text-[var(--ms-ink)] truncate">
                              {formatCount(a.count)} {a.label}
                            </div>
                            <div className="text-[11.5px] text-[var(--ms-ink-3)] truncate mt-0.5">
                              {a.rightBadge ? `${a.rightBadge} · ${a.helper}` : a.helper}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(a.to)}
                          className="shrink-0 rounded-xl bg-[#008080] hover:bg-[#006B6B] px-3 py-2 text-[12px] font-semibold text-white active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                        >
                          {ctaText}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* New PG Inquiries Card (A4 / C7) */}
            {inquiries.length > 0 && (
              <button
                type="button"
                onClick={() => setInquiriesOpen(true)}
                className="w-full rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-[var(--ms-brand-600)] text-white flex items-center justify-center shrink-0">
                    <Users className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--ms-brand-800)] truncate">
                      New inquiries ({inquiries.length})
                    </div>
                    <div className="text-[11px] text-teal-800/80 truncate">
                      Latest: {inquiries[0]?.tenantName || "Prospective Tenant"}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--ms-brand-600)] shrink-0" />
              </button>
            )}

            {/* R7-22: Support & Community — shared OwnerSupportCommunityCards matching web */}
            <section className="pt-1">
              <OwnerSupportCommunityCards />
            </section>
          </>
        )}
      </div>

      {/* PG Inquiries Sheet (A4 / C7) */}
      <BottomSheet open={inquiriesOpen} onClose={() => setInquiriesOpen(false)} title={`PG Inquiries (${inquiries.length})`}>
        <div className="space-y-2.5">
          {inquiries.length === 0 ? (
            <p className="text-xs text-[var(--ms-ink-3)] py-4 text-center">No inquiries yet.</p>
          ) : (
            inquiries.map((inq) => {
              const isNew =
                Boolean(inq.createdAt) &&
                Date.now() - new Date(inq.createdAt).getTime() < 24 * 60 * 60 * 1000;
              const isContacted = Boolean(contactedIds[inq.id]);
              const cleanPhone = String(inq.tenantPhone || "").replace(/\D/g, "").slice(-10);
              return (
                <div key={inq.id} className="rounded-xl border border-[var(--ms-divider)] p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-[var(--ms-ink)] truncate">{inq.tenantName}</span>
                      {isNew && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          New
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[var(--ms-ink-3)] shrink-0">
                      {inq.createdAt ? new Date(inq.createdAt).toLocaleString("en-IN") : ""}
                    </span>
                  </div>
                  {inq.message && <p className="text-[var(--ms-ink-2)]">{inq.message}</p>}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {inq.tenantPhone && (
                      <a
                        href={`tel:${inq.tenantPhone}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 font-semibold text-[var(--ms-brand-600)]"
                      >
                        Call {inq.tenantPhone}
                      </a>
                    )}
                    {cleanPhone.length === 10 && (
                      <a
                        href={`https://wa.me/91${cleanPhone}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700"
                      >
                        WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleInquiryContacted(inq.id)}
                      className={`ml-auto rounded-lg border px-2.5 py-1.5 font-semibold ${
                        isContacted
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                          : "border-[var(--ms-divider)] text-[var(--ms-ink-2)]"
                      }`}
                    >
                      {isContacted ? "Contacted ✓" : "Mark contacted"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </BottomSheet>

      {/* Count Explanation Sheet (C6.4) */}
      <BottomSheet open={countInfoOpen} onClose={() => setCountInfoOpen(false)} title="Occupancy & Residents Count">
        <div className="space-y-2.5 text-[13px] text-[var(--ms-ink-2)] leading-relaxed">
          <p>
            <strong>Occupied Beds ({formatCount(summary.occupiedBeds)})</strong> comes from your room &amp; bed layout across{" "}
            {formatCount(summary.totalBeds)} total beds ({summary.occupancyPct}% full).
          </p>
          <p>
            <strong>Residents ({formatCount(summary.totalTenants)})</strong> is the number of active tenant profiles registered in this PG.
            Beds marked occupied without an active tenant profile (e.g., reserved/blocked or staff beds) account for the difference.
          </p>
          <PrimaryButton type="button" className="w-full mt-2" onClick={() => setCountInfoOpen(false)}>
            Got it
          </PrimaryButton>
        </div>
      </BottomSheet>

      {/* Search Actions & Tenants Sheet */}
      <BottomSheet open={searchOpen} onClose={() => setSearchOpen(false)} title="Search Actions & Tenants">
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-page)] px-3 h-11">
            <Search className="h-4 w-4 text-[var(--ms-ink-3)]" />
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search rent, kiraya, tenant, wifi, complaint..."
              className="w-full bg-transparent text-[14px] text-[var(--ms-ink)] placeholder:text-[var(--ms-placeholder)] focus:outline-none"
            />
          </div>

          {matchingTenants.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-ink-3)] px-1">
                Tenants
              </div>
              <div className="divide-y divide-[var(--ms-divider)] rounded-2xl border border-[var(--ms-border)] overflow-hidden">
                {matchingTenants.map((t) => (
                  <ListRow
                    key={t.id}
                    tone="teal"
                    icon={<Users className="h-5 w-5" />}
                    title={t.name || "Tenant"}
                    subtitle={`Room ${(t as any).roomNumber ?? "—"}`}
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/tenants/${t.id}`);
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-ink-3)] px-1">
              Screens & Actions
            </div>
            <div className="divide-y divide-[var(--ms-divider)] rounded-2xl border border-[var(--ms-border)] overflow-hidden">
              {searchResults.map((item) => (
                <ListRow
                  key={item.id}
                  tone="blue"
                  icon={<MoreHorizontal className="h-5 w-5" />}
                  title={item.label}
                  subtitle={item.subtitle}
                  onClick={() => {
                    setSearchOpen(false);
                    navigate(item.route);
                  }}
                />
              ))}
              {searchResults.length === 0 && (
                <div className="p-4 text-center text-[13px] text-[var(--ms-ink-3)]">No matching actions found</div>
              )}
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* More Quick Actions Sheet */}
      <BottomSheet open={moreActionsOpen} onClose={() => setMoreActionsOpen(false)} title="All Quick Actions">
        <div className="divide-y divide-[var(--ms-divider)] rounded-2xl border border-[var(--ms-border)] overflow-hidden">
          {desktopDropdownExtras.map((item) => (
            <ListRow
              key={item.label}
              tone={item.tone}
              icon={item.icon}
              title={item.label}
              subtitle={item.subtitle}
              onClick={() => {
                setMoreActionsOpen(false);
                navigate(item.to);
              }}
            />
          ))}
        </div>
      </BottomSheet>

      <AccountManagerSheet open={managerSheetOpen} onOpenChange={setManagerSheetOpen} />
    </PageScaffold>
  );
}
