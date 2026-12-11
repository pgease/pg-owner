import { useEffect, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, UserPlus, IndianRupee, BedDouble, Users, MessageSquareWarning, RefreshCw, ChevronDown, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authStorage } from "@/api/http";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CanAccess, CanAccessPage } from "@/components/PermissionGuard";
import { PageHeader } from "@/components/common/PageHeader";
import { MetricDisplay } from "@/components/common/MetricDisplay";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useApp } from "@/context/AppContext";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";
import { useEntitlements } from "@/hooks/useEntitlements";
import { CelebrationDialog } from "@/components/CelebrationDialog";
import { TrialExpiredGateModal } from "@/components/common/TrialExpiredGateModal";
import { formatInr } from "@/lib/rentDashboard";
import { useDashboardData } from "@/components/dashboard/useDashboardData";
import { MobileDashboardV2 } from "@/mobile/pages/MobileDashboardV2";
import { AttentionList } from "@/components/dashboard/AttentionList";
import { OccupancyCard } from "@/components/dashboard/OccupancyCard";
import { PendingRentCard } from "@/components/dashboard/PendingRentCard";
import { RoomGrid } from "@/components/dashboard/RoomGrid";
import { MonthlyKpiDashboard } from "@/components/dashboard/MonthlyKpiDashboard";
import { OwnerSupportCommunityCards } from "@/components/dashboard/OwnerSupportCommunityCards";
import { SetupChecklistCard } from "@/components/dashboard/SetupChecklistCard";
import { cn } from "@/lib/utils";

const Dashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { properties, selectedPgId, isLoadingProperties } = useApp();
  const list = Array.isArray(properties) ? properties : [];
  const selectedPg = list.find((p) => p.id === selectedPgId);
  const subAccess = useSubscriptionAccess();
  const entitlements = useEntitlements();

  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [celebrationPgName, setCelebrationPgName] = useState("");
  const [gateModalOpen, setGateModalOpen] = useState(false);

  const handleCloseCelebration = useCallback(() => {
    setCelebrationOpen(false);
  }, []);

  // If user is not logged in, immediately redirect to login (never show empty dashboard)
  useEffect(() => {
    if (!authStorage.isLoggedIn()) {
      authStorage.clear();
      navigate("/login", { replace: true });
      return;
    }

    // If logged in and properties finished loading, but owner has zero properties, redirect to onboarding
    const justOnboarded = Boolean((location.state as { justOnboarded?: boolean } | null)?.justOnboarded);
    if (!isLoadingProperties && list.length === 0 && !justOnboarded) {
      navigate("/onboarding", { replace: true });
    }
  }, [isLoadingProperties, list.length, location.state, navigate]);

  // Celebration dialog right after onboarding.
  useEffect(() => {
    const state = location.state as { justOnboarded?: boolean; pgName?: string } | null;
    if (state?.justOnboarded) {
      setCelebrationPgName(state.pgName || "");
      setCelebrationOpen(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Show the expired-plan prompt once per session if not previously dismissed.
  useEffect(() => {
    if (
      !subAccess.isLoading &&
      subAccess.isExpired &&
      !sessionStorage.getItem("trial_expired_gate_dismissed") &&
      !localStorage.getItem("trial_expired_gate_dismissed")
    ) {
      setGateModalOpen(true);
    }
  }, [subAccess.isExpired, subAccess.isLoading]);

  const handleGateModalClose = (open: boolean) => {
    setGateModalOpen(open);
    if (!open) {
      sessionStorage.setItem("trial_expired_gate_dismissed", "true");
      localStorage.setItem("trial_expired_gate_dismissed", "true");
    }
  };

  const data = useDashboardData(selectedPgId);

  const handleAddProperty = () => {
    if (subAccess.isExpired) setGateModalOpen(true);
    else navigate("/onboarding", { state: { forceShowForm: true } });
  };

  if (isLoadingProperties) {
    return (
      <div className="flex h-[60vh] w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#008080]" />
      </div>
    );
  }

  if (!selectedPgId) {
    if (!list.length) {
      return (
        <div className="flex h-[60vh] w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#008080]" />
        </div>
      );
    }
    return (
      <CanAccessPage permission="dashboard_view">
        <div className="md:hidden"><MobileDashboardV2 /></div>
        <div className="mx-auto hidden max-w-lg pt-10 md:block">
          <div className="register-card p-6">
            <EmptyState
              icon={<Building2 />}
              title={list.length ? "Select a property to continue" : "Add your first property"}
              description={
                list.length
                  ? "Use the property switcher in the top bar to choose which PG you want to manage."
                  : "Set up your PG once — rooms, beds and tenants — and this dashboard will show what needs your attention every day."
              }
              action={!list.length ? <Button onClick={handleAddProperty}>Add property</Button> : undefined}
            />
          </div>
        </div>
        <CelebrationDialog open={celebrationOpen} onClose={handleCloseCelebration} pgName={celebrationPgName} />
        <TrialExpiredGateModal open={gateModalOpen} onOpenChange={handleGateModalClose} featureName="Add New Property" />
      </CanAccessPage>
    );
  }

  const { beds, tenants, complaints, rent, loading, isError } = data;
  const cheerful = !entitlements.isLoading && (entitlements.isTrial || entitlements.isPro) && !entitlements.isExpired;
  const planLine = entitlements.isExpired ? "Plan Required" : "PG Ease Plan";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const currentMonthName = MONTHS[rent.month - 1];
  const shortMonthName = currentMonthName.slice(0, 3);

  return (
    <CanAccessPage permission="dashboard_view">
      <div className="md:hidden"><MobileDashboardV2 /></div>
      <div className="hidden space-y-6 pb-6 md:block">
        <PageHeader
          title={selectedPg?.name ?? "Dashboard"}
          description={selectedPg?.address || `Overview for ${currentMonthName} ${rent.year}`}
          actions={
            <>
              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-9 p-0 text-[var(--gray-600)]"
                onClick={data.refetchAll}
                aria-label="Refresh dashboard"
                disabled={data.isFetching}
              >
                <RefreshCw className={cn("h-4 w-4", data.isFetching && "animate-spin")} />
              </Button>
              <CanAccess permission="tenant_add">
                <Button className="gap-1.5" onClick={() => navigate("/tenants/add")}>
                  <UserPlus className="h-4 w-4" /> Add tenant
                </Button>
              </CanAccess>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" className="gap-1.5">
                    Quick actions <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onClick={() => navigate("/rent-payments")} className="gap-2">
                    <IndianRupee className="h-4 w-4 text-[var(--brand-600)]" /> Record rent payment
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/my-pgs/structure")} className="gap-2">
                    <BedDouble className="h-4 w-4 text-[var(--gray-600)]" /> PG Layout & Beds
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/tenants/kyc")} className="gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" /> Verify KYC
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/complaints")} className="gap-2">
                    <MessageSquareWarning className="h-4 w-4 text-amber-600" /> View complaints
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        />

        <section
          className={cn(
            "rounded-md border px-4 py-4 sm:px-5",
            cheerful
              ? "border-[#B7DEDE] bg-gradient-to-r from-[#E8F4F4] via-white to-[#F4FBFB]"
              : "border-[#E2E6EA] bg-white",
          )}
        >
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#008080]">{planLine}</p>
          <h2 className="mt-1 text-[18px] font-semibold leading-snug text-[#18212B]">
            {cheerful ? `Welcome back to ${selectedPg?.name ?? "your PG"}` : selectedPg?.name ?? "Your PG"}
          </h2>
          <p className="mt-1 max-w-2xl text-[14px] leading-5 text-[#3D4A57]">
            {cheerful
              ? `${currentMonthName} is open. Collect what’s due, fill empty beds, and clear the list below.`
              : `${currentMonthName}: occupancy, rent still due, and the items that need a decision.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" className="gap-1.5" onClick={() => navigate("/rent-payments")}>
              <IndianRupee className="h-4 w-4" /> Record payment
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => navigate("/tenants")}>
              <Users className="h-4 w-4" /> View tenants
            </Button>
          </div>
        </section>

        {isError ? (
          <div className="register-card p-6">
            <ErrorState
              title="Couldn't load your dashboard"
              description="We couldn't reach the server. Check your connection and try again."
              onRetry={data.refetchAll}
              retrying={data.isFetching}
            />
          </div>
        ) : (
          <>
            <SetupChecklistCard propertyId={selectedPgId} />

            {/* Month-Wise Comprehensive Operational & Pro KPIs (PG-OWNER-KPIS.md) */}
            <MonthlyKpiDashboard
              propertyId={selectedPgId}
              propertyName={selectedPg?.name}
            />

            {/* Pending Rent Quick Collection */}
            <PendingRentCard data={data} />

            {/* Rooms Structure / Bed Grid */}
            <RoomGrid data={data} />

            {/* Owner Support, WhatsApp Community, Video Tutorials & Dedicated Manager */}
            <OwnerSupportCommunityCards />
          </>
        )}
      </div>
      <CelebrationDialog open={celebrationOpen} onClose={handleCloseCelebration} pgName={celebrationPgName} />
      <TrialExpiredGateModal open={gateModalOpen} onOpenChange={handleGateModalClose} featureName="PG Management" />
    </CanAccessPage>
  );
};

export default Dashboard;
