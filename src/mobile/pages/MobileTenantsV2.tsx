import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, Download, LayoutList, MoreHorizontal, MoreVertical, Phone, Plus, Search, Users } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { isTenantKycVerified, isTenantOnNotice, usePropertySummary } from "@/mobile/hooks/usePropertySummary";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { formatCount, formatINR } from "@/mobile/utils/formatters";
import {
  indianMobileLinks,
  tenantListAgreementBadge,
  tenantListRentBadge,
  tenantPhoneRaw,
} from "@/mobile/utils/tenantListCard";
import { cn } from "@/lib/utils";
import { MobileAppHeader } from "@/mobile/components/ui/MobileHeaders";
import { PageScaffold } from "@/mobile/components/ui/PageScaffold";
import {
  ActiveFilterPills,
  Avatar,
  BottomSheet,
  ExtendedFAB,
  FilterButton,
  FilterChips,
  ListRow,
  MobileCard,
  OutlineButton,
  PrimaryButton,
  SkeletonBlock,
  StatusChip,
  SwipeTabs,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState, MascotErrorState } from "@/mobile/components/ui/MascotStates";
import { toast } from "@/components/ui/use-toast";

function TenantContactLink({
  href,
  label,
  className,
  children,
}: {
  href: string | null;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const classes = cn(
    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ms-brand-600)]",
    className,
  );
  if (!href) {
    return (
      <button type="button" disabled aria-label={label} title="No phone number" className={cn(classes, "opacity-40 cursor-not-allowed")}>
        {children}
      </button>
    );
  }
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className={classes}
    >
      {children}
    </a>
  );
}

export function MobileTenantsV2({ onExport }: { onExport?: () => void }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedPgId } = useApp();
  const { summary, tenants, isLoading, tenantsError, refetchAll, refetchTenants } = usePropertySummary(selectedPgId);
  const { isOffline, lastUpdated } = useNetworkStatus();

  const initialTabParam = searchParams.get("tab");
  const [tab, setTab] = useState<"residents" | "notice" | "leads">(
    initialTabParam === "leads" ? "leads" : initialTabParam === "notice" ? "notice" : "residents",
  );

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "leads") setTab("leads");
    else if (t === "notice") setTab("notice");
  }, [searchParams]);

  const handleTabChange = (next: "residents" | "notice" | "leads") => {
    setTab(next);
    const params = new URLSearchParams(searchParams);
    if (next === "leads" || next === "notice") params.set("tab", next);
    else params.delete("tab");
    setSearchParams(params, { replace: true });
  };
  const [search, setSearch] = useState("");
  const [kycFilter, setKycFilter] = useState<"all" | "pending" | "verified">("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftKyc, setDraftKyc] = useState<"all" | "pending" | "verified">("all");
  const [fabCollapsed, setFabCollapsed] = useState(false);
  const [actionTenant, setActionTenant] = useState<any | null>(null);
  const [overflowOpen, setOverflowOpen] = useState(false);

  useEffect(() => {
    const el = document.getElementById("main-content");
    if (!el) return;
    let lastY = el.scrollTop;
    const onScroll = () => {
      const y = el.scrollTop;
      if (y > lastY + 8 && y > 40) setFabCollapsed(true);
      else if (y < lastY - 8 || y <= 20) setFabCollapsed(false);
      lastY = y;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const activeFilterCount = kycFilter !== "all" ? 1 : 0;
  const hasActiveFilter = search.trim().length > 0 || kycFilter !== "all";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t: any) => {
      if (tab === "notice" && !isTenantOnNotice(t)) return false;
      if (kycFilter === "pending" && isTenantKycVerified(t)) return false;
      if (kycFilter === "verified" && !isTenantKycVerified(t)) return false;
      if (!q) return true;
      const name = String(t.name ?? "").toLowerCase();
      const phone = String(t.phone ?? t.mobileContactNumber ?? "").toLowerCase();
      const room = String(t.roomNumber ?? t.room?.roomNumber ?? "").toLowerCase();
      return name.includes(q) || phone.includes(q) || room.includes(q);
    });
  }, [tenants, tab, kycFilter, search]);

  const handleAddTenant = () => {
    if (isOffline) {
      toast({ title: "You're offline", description: "Connect to the internet to add a tenant." });
      return;
    }
    navigate("/tenants/add");
  };

  const clearFilters = () => {
    setSearch("");
    setKycFilter("all");
  };

  const openFilterSheet = () => {
    setDraftKyc(kycFilter);
    setFilterOpen(true);
  };

  const draftCount = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t: any) => {
      if (tab === "notice" && !isTenantOnNotice(t)) return false;
      if (draftKyc === "pending" && isTenantKycVerified(t)) return false;
      if (draftKyc === "verified" && !isTenantKycVerified(t)) return false;
      if (!q) return true;
      const name = String(t.name ?? "").toLowerCase();
      const phone = String(t.phone ?? t.mobileContactNumber ?? "").toLowerCase();
      const room = String(t.roomNumber ?? t.room?.roomNumber ?? "").toLowerCase();
      return name.includes(q) || phone.includes(q) || room.includes(q);
    }).length;
  }, [tenants, tab, draftKyc, search]);

  const activePills = kycFilter !== "all"
    ? [
        {
          id: "kyc",
          label: kycFilter === "pending" ? "KYC Pending" : "KYC Verified",
          onRemove: () => setKycFilter("all"),
        },
      ]
    : [];

  return (
    <PageScaffold
      isOffline={isOffline}
      lastUpdated={lastUpdated}
      onRefresh={refetchAll}
      header={
        <MobileAppHeader
          title="Tenants"
          subtitle={`${formatCount(summary.totalTenants)} registered`}
          rightActions={
            <button
              type="button"
              onClick={() => setOverflowOpen(true)}
              className="h-9 w-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              aria-label="More tenant options"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          }
        />
      }
    >
      <div className="px-4 pt-4 pb-24 space-y-3.5">
        {/* Search + Filter Sheet Button (R6) */}
        <div className="flex items-center gap-2">
          <div className="flex-1 ms-tile h-11 px-3.5 flex items-center gap-2.5">
            <Search className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or room..."
              className="w-full bg-transparent text-[13px] text-[var(--ms-ink)] placeholder:text-[var(--ms-placeholder)] focus:outline-none"
            />
          </div>
          <FilterButton activeCount={activeFilterCount} onClick={openFilterSheet} />
        </div>

        <ActiveFilterPills pills={activePills} onClearAll={clearFilters} />

        {/* Summary Strip */}
        <div className="text-[12px] text-[var(--ms-ink-3)] flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
          <span>{formatCount(summary.totalTenants)} residents</span>
          <span>·</span>
          <span>{formatCount(summary.totalTenants - summary.kycPendingTenants)} KYC verified</span>
          <span>·</span>
          <span>{formatCount(summary.onNoticeTenants)} on notice</span>
        </div>

        {/* R5: SwipeTabs */}
        <SwipeTabs
          tabs={[
            { id: "residents", label: "Residents", badge: summary.totalTenants },
            { id: "notice", label: "Notice Period", badge: summary.onNoticeTenants },
            { id: "leads", label: "Leads" },
          ]}
          value={tab}
          onChange={(v) => handleTabChange(v as typeof tab)}
        >
          {/* Content */}
        {tab === "leads" ? (
          <div className="min-h-[46dvh] flex items-center justify-center py-4">
            <MascotEmptyState
              variant="empty"
              size="lg"
              title="Coming soon"
              message="Leads from people who enquire about your PG will show up here."
            />
          </div>
        ) : isLoading ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-20 w-full" />
            <SkeletonBlock className="h-20 w-full" />
            <SkeletonBlock className="h-20 w-full" />
          </div>
        ) : tenantsError ? (
          <MobileCard>
            <MascotErrorState
              title="Couldn't load tenants"
              message="We couldn't fetch your tenant list right now. Please try again."
              onRetry={() => void refetchTenants()}
            />
          </MobileCard>
        ) : filtered.length === 0 ? (
          <div className="min-h-[46dvh] flex items-center justify-center py-4">
            {tab === "notice" && !hasActiveFilter ? (
              <MascotEmptyState
                variant="empty"
                size="lg"
                title="No tenants on notice"
                message="Tenants who give notice will appear here."
              />
            ) : hasActiveFilter ? (
              <MascotEmptyState
                variant="empty"
                size="lg"
                title="No matching tenants"
                message="Try adjusting your search or filter chips."
                actionLabel="Clear filters"
                onAction={clearFilters}
              />
            ) : (
              <MascotEmptyState
                variant="empty"
                size="lg"
                title="No tenants yet"
                message="Tap the button below to add your first tenant"
                actionLabel="+ Add Tenant"
                onAction={handleAddTenant}
              />
            )}
          </div>
        ) : (
          <div className="space-y-2.5 ms-scroll-fab-pad">
            {filtered.map((t: any) => {
              const verified = isTenantKycVerified(t);
              const onNotice = isTenantOnNotice(t);
              const roomNum = t.roomNumber ?? t.room?.roomNumber ?? "—";
              const bedNum = t.bedNumber ?? t.bed?.bedNumber;
              const rentAmt = t.monthlyRent ?? t.rentAmount ?? t.rent ?? 0;
              const rentBadge = tenantListRentBadge(t);
              const agreementBadge = tenantListAgreementBadge(t);
              const contact = indianMobileLinks(tenantPhoneRaw(t));
              const displayName = t.name || "Resident";
              const openTenant = () => navigate(`/tenants/${t.id}`);

              return (
                <MobileCard
                  key={t.id}
                  className="p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <div
                      role="link"
                      tabIndex={0}
                      onClick={openTenant}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") openTenant();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 cursor-pointer"
                    >
                      <Avatar name={t.name || "Tenant"} src={t.photoUrl} size={44} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">
                            {displayName}
                          </span>
                          <span className="text-[14px] font-semibold text-[var(--ms-brand-text)] tabular-nums whitespace-nowrap shrink-0 break-normal">
                            {formatINR(rentAmt)}
                          </span>
                        </div>
                        <div className="text-[12px] text-[var(--ms-ink-3)] mt-0.5 truncate">
                          Room {roomNum}
                          {bedNum ? ` · Bed ${bedNum}` : ""}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActionTenant(t)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ms-page)] text-[var(--ms-ink-3)] shrink-0 cursor-pointer"
                      aria-label="Tenant actions"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                  <div
                    data-testid={`tenant-badges-${t.id}`}
                    onClick={openTenant}
                    className="mt-2 flex w-full min-w-0 max-w-full flex-nowrap items-center gap-1 overflow-x-auto overscroll-x-contain ms-no-scrollbar cursor-pointer [&>*]:h-5 [&>*]:shrink-0 [&>*]:gap-0.5 [&>*]:px-1.5 [&>*]:text-[11px] [&_span]:whitespace-nowrap [&_span]:break-normal"
                  >
                    <StatusChip label={rentBadge.label} tone={rentBadge.tone} />
                    <StatusChip label={agreementBadge.label} tone={agreementBadge.tone} />
                    <StatusChip
                      label="KYC"
                      tone={verified ? "success" : "pending"}
                      icon={verified ? <CheckCircle2 className="h-3 w-3 shrink-0" /> : <Clock className="h-3 w-3 shrink-0" />}
                    />
                    {onNotice && <StatusChip label="On Notice" tone="pending" />}
                  </div>
                  {(() => {
                    const duesAmt = Number(
                      t.pendingAmount ??
                        t.duesAmount ??
                        t.totalDues ??
                        (String(t.rentStatus || "").toLowerCase() === "pending" ||
                        String(t.rentStatus || "").toLowerCase() === "overdue"
                          ? rentAmt
                          : 0),
                    );
                    const hasDues = Number.isFinite(duesAmt) && duesAmt > 0;
                    return (
                      <div className="mt-2.5 pt-2.5 border-t border-[var(--ms-divider)] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/tenants/${t.id}/add-dues`)}
                          className="text-left min-w-0 inline-flex items-baseline gap-1 h-8 items-center cursor-pointer"
                        >
                          <span className="text-[12px] font-medium text-[var(--ms-ink-3)]">Dues:</span>
                          <span
                            className={`text-[13px] font-bold tabular-nums truncate ${
                              hasDues ? "text-amber-600" : "text-emerald-600"
                            }`}
                          >
                            {hasDues ? formatINR(duesAmt) : "No Dues"}
                          </span>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/tenants/${t.id}/add-dues`)}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#008080]/35 bg-[#008080]/5 px-2.5 text-[12px] font-semibold text-[#008080] active:scale-95 transition-transform cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Dues</span>
                          </button>
                          {hasDues && (
                            <button
                              type="button"
                              onClick={() => navigate("/rent-payments/reminders")}
                              className="inline-flex h-8 items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 text-[12px] font-semibold text-amber-700 active:scale-95 transition-transform cursor-pointer"
                              aria-label={`Remind ${displayName}`}
                            >
                              <span>Remind</span>
                            </button>
                          )}
                          <TenantContactLink
                            href={contact.tel}
                            label={`Call ${displayName}`}
                            className="bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)]"
                          >
                            <Phone className="h-4 w-4" />
                          </TenantContactLink>
                          <TenantContactLink
                            href={contact.whatsapp}
                            label={`WhatsApp ${displayName}`}
                            className="bg-[var(--ms-tone-emerald-bg)] text-[var(--ms-tone-emerald-fg)]"
                          >
                            <WhatsAppIcon className="h-4 w-4" />
                          </TenantContactLink>
                        </div>
                      </div>
                    );
                  })()}
                </MobileCard>
              );
            })}
          </div>
        )}
        </SwipeTabs>
      </div>

      {/* R7-11: Filter BottomSheet (no Row Density) */}
      <BottomSheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filter Tenants">
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-[var(--ms-ink-2)]">KYC Status</div>
            <FilterChips
              items={[
                { id: "all", label: "All", count: summary.totalTenants },
                { id: "pending", label: "KYC pending", count: summary.kycPendingTenants },
                { id: "verified", label: "Verified", count: Math.max(0, summary.totalTenants - summary.kycPendingTenants) },
              ]}
              value={draftKyc}
              onChange={(v) => setDraftKyc(v as typeof draftKyc)}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <OutlineButton
              onClick={() => {
                setDraftKyc("all");
                setKycFilter("all");
                setFilterOpen(false);
              }}
            >
              Reset
            </OutlineButton>
            <PrimaryButton
              onClick={() => {
                setKycFilter(draftKyc);
                setFilterOpen(false);
              }}
            >
              Show {draftCount} {draftCount === 1 ? "tenant" : "tenants"}
            </PrimaryButton>
          </div>
        </div>
      </BottomSheet>

      {tab === "residents" && (
        <ExtendedFAB
          icon={<Plus className="h-5 w-5" />}
          label="Add Tenant"
          collapsed={fabCollapsed}
          onClick={handleAddTenant}
          className="z-[35]"
        />
      )}

      <BottomSheet open={overflowOpen} onClose={() => setOverflowOpen(false)} title="Tenant Options">
        <div className="divide-y divide-[var(--ms-divider)] rounded-2xl border border-[var(--ms-border)] overflow-hidden">
          {onExport && (
            <ListRow
              tone="green"
              icon={<Download className="h-5 w-5" />}
              title="Export Tenants CSV"
              subtitle="Download resident list"
              onClick={() => {
                setOverflowOpen(false);
                onExport();
              }}
            />
          )}
          <ListRow
            tone="amber"
            icon={<Clock className="h-5 w-5" />}
            title="Notice Period Management"
            subtitle="Extend, cancel or move out"
            onClick={() => {
              setOverflowOpen(false);
              navigate("/tenants/notice-period");
            }}
          />
        </div>
      </BottomSheet>

      <BottomSheet
        open={Boolean(actionTenant)}
        onClose={() => setActionTenant(null)}
        title={actionTenant?.name || "Tenant Actions"}
      >
        {actionTenant && (
          <div className="divide-y divide-[var(--ms-divider)] rounded-2xl border border-[var(--ms-border)] overflow-hidden">
            <ListRow
              tone="teal"
              icon={<Users className="h-5 w-5" />}
              title="Open Full Tenant Record"
              subtitle="Joining form, passbook, KYC & payments"
              onClick={() => {
                const id = actionTenant.id;
                setActionTenant(null);
                navigate(`/tenants/${id}`);
              }}
            />
            <ListRow
              tone="amber"
              icon={<Clock className="h-5 w-5" />}
              title="Notice Period Actions"
              subtitle="Extend, cancel notice or move out"
              onClick={() => {
                const id = actionTenant.id;
                setActionTenant(null);
                navigate(`/tenants/notice-period?tenantId=${id}`);
              }}
            />
          </div>
        )}
      </BottomSheet>
    </PageScaffold>
  );
}
