import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { FileSavedSheetHost } from "@/components/common/FileSavedSheetHost";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import RequireAuth from "@/components/auth/RequireAuth";
import RequireOwner from "@/components/auth/RequireOwner";
import Dashboard from "./pages/Dashboard";
import Tenants from "./pages/Tenants";
import AddTenantPage from "./pages/tenants/AddTenantPage";
import TenantDetailPage from "./pages/tenants/TenantDetailPage";
import AddTenantDuesPage from "./pages/tenants/AddTenantDuesPage";
import TenantJourneyPage from "./pages/tenants/TenantJourneyPage";
import MyPGs from "./pages/MyPGs";
import RentPayments from "./pages/RentPayments";
import Finance from "./pages/Finance";
import PaymentApprovalsPage from "./pages/payments/PaymentApprovalsPage";
import Complaints from "./pages/Complaints";
import Staff from "./pages/Staff";
import Reports from "./pages/Reports";
import Plans from "./pages/Plans";
import SettingsPage from "./pages/SettingsPage";
import { InventoryManagementPage } from "./pages/inventory/InventoryManagementPage";
import Support from "./pages/Support";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import TermsConditionsPage from "./pages/TermsConditionsPage";
import ContactUsPage from "./pages/ContactUsPage";
import Login from "./pages/Login";
import { PublicAuthGate } from "./components/auth/PublicAuthGate";
import { OfflineScreen } from "./components/layout/OfflineScreen";
import NotificationsPage from "./pages/NotificationsPage";
import Onboarding from "./pages/Onboarding";
import NotFound from "./pages/NotFound";
import Structure from "./pages/Structure";
import Kyc from "./pages/Kyc";
import { AppProvider } from "./context/AppContext";
import { PermissionProvider } from "./context/PermissionContext";
import TeamIndex from "./pages/team/TeamIndex";
import AddStaff from "./pages/team/AddStaff";
import EditStaffPermissions from "./pages/team/EditStaffPermissions";
import PermissionsMatrixPage from "./pages/team/PermissionsMatrixPage";
import { FeaturePlaceholder } from "./pages/FeaturePlaceholder";
import LeadsPage from "./pages/tenants/LeadsPage";
import SprintToolsPage from "./pages/operations/SprintToolsPage";
import WifiManagementPage from "./pages/property/WifiManagementPage";
import PropertyNoticesPage from "./pages/property/PropertyNoticesPage";
import GuestRequestsPage from "./pages/operations/GuestRequestsPage";
import NightOutRequestsPage from "./pages/operations/NightOutRequestsPage";
import FoodDiningPage from "./pages/food/FoodDiningPage";
import ActivityLogsPage from "./pages/ActivityLogsPage";
import NoticePeriodPage from "./pages/tenants/NoticePeriodPage";
import BankAccountPage from "./pages/property/BankAccountPage";
import { PaymentKycPage } from "./pages/property/PaymentKycPage";
import AmenitiesPage from "./pages/property/AmenitiesPage";
import RestrictionsPage from "./pages/property/RestrictionsPage";
import WhatsAppRedirectPage, { TenantExternalRedirect } from "./pages/WhatsAppRedirectPage";
import GroupChatPage from "./pages/chat/GroupChatPage";
import ReferralsPage from "./pages/ReferralsPage";
import ApiCatalogPage from "./pages/reference/ApiCatalogPage";
import PublicListingPage from "./pages/property/PublicListingPage";
import FeatureCataloguePage from "./pages/FeatureCataloguePage";
import { TutorialProvider } from "./context/TutorialContext";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { setAppStatusBar } from "@/utils/statusBar";
import { hydrateTheme } from "@/utils/theme";
import { hydrateAuthStorage, initPersistentAuthLifecycle, isAuthHydrated } from "@/api/http";
import { isAppShell, hideSplashScreen } from "@/lib/appShell";
import { AnimatedSplash } from "@/components/common/AnimatedSplash";
import { resolveActiveTab } from "@/mobile/components/ui/MobileBottomNavV2";
import { ConfirmDialog } from "@/mobile/components/ui/Primitives";

import { GlobalErrorBoundary } from "@/components/common/GlobalErrorBoundary";
import GalleryPage from "@/mobile/pages/GalleryPage";
import MobileMenuV2 from "@/mobile/pages/MobileMenuV2";
import SendRemindersPage from "@/mobile/pages/SendRemindersPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: !isAppShell(),
    },
    mutations: {
      retry: 0,
    },
  },
});

const AppResumeRefresher = () => {
  useEffect(() => {
    if (!isAppShell()) return;
    const capApp = (window as any)?.Capacitor?.Plugins?.App;
    if (!capApp?.addListener) return;
    let listener: { remove: () => void } | undefined;
    Promise.resolve(
      capApp.addListener("appStateChange", ({ isActive }: { isActive: boolean }) => {
        if (isActive) {
          void queryClient.invalidateQueries({ refetchType: "active" });
        }
      }),
    ).then((handle) => {
      listener = handle;
    }).catch(() => {});
    return () => {
      listener?.remove?.();
    };
  }, []);
  return null;
};

const AndroidBackManager = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [exitOpen, setExitOpen] = useState(false);

  useEffect(() => {
    const isMobile = typeof window !== "undefined" && (window.innerWidth < 768 || Boolean((window as any).Capacitor?.isNativePlatform?.()));
    if (isMobile) setAppStatusBar(true);
  }, [location.pathname]);

  useEffect(() => {
    const handleBack = (): "handled" | "exit" => {
      // 1. Close open dialog/sheet/dropdown if any
      const closeBtn = document.querySelector('[data-state="open"] button[aria-label="Close"]') as HTMLButtonElement | null;
      if (closeBtn) {
        closeBtn.click();
        return "handled";
      }

      const tab = resolveActiveTab(location.pathname);
      const isTabRoot = ["/dashboard", "/", "/kpis", "/my-pgs", "/tenants", "/rent-payments", "/menu"].includes(location.pathname);

      // 2. Pushed screen -> pop
      if (!isTabRoot) {
        navigate(-1);
        return "handled";
      }

      // 3. Non-dashboard tab root -> go to Dashboard
      if (tab !== "dashboard") {
        navigate("/dashboard");
        return "handled";
      }

      // 4. Dashboard root -> show Exit confirm dialog
      setExitOpen(true);
      return "handled";
    };

    (window as any).__pgeaseHandleBack = handleBack;

    const capApp = (window as any).Capacitor?.Plugins?.App;
    if (!capApp?.addListener) return;

    const listener = capApp.addListener("backButton", () => {
      handleBack();
    });

    return () => {
      delete (window as any).__pgeaseHandleBack;
      void listener?.then?.((h: { remove: () => void }) => h.remove());
    };
  }, [location.pathname, navigate]);

  const handleConfirmExit = () => {
    const capApp = (window as any).Capacitor?.Plugins?.App;
    if (capApp?.exitApp) {
      void capApp.exitApp();
    }
  };

  return (
    <ConfirmDialog
      open={exitOpen}
      onOpenChange={setExitOpen}
      title="Exit PG Ease?"
      description="Are you sure you want to close PG Ease Manager?"
      confirmLabel="Exit"
      cancelLabel="Cancel"
      onConfirm={handleConfirmExit}
    />
  );
};

const OWNER_SPLASH_SKIP_PREFIXES = ["/pay", "/checkout", "/wa", "/kyc", "/notice"];

const OwnerSplashGate = () => {
  const { pathname } = useLocation();
  const [hydrated, setHydrated] = useState(() => isAuthHydrated());
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined" || !isAppShell()) return false;
    try {
      if (window.sessionStorage.getItem("pgease_owner_splash_done") === "1") return false;
    } catch {
      return false;
    }
    return !OWNER_SPLASH_SKIP_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  });

  useEffect(() => {
    if (!visible) return;
    setAppStatusBar(true);
    void hideSplashScreen();
    try {
      window.sessionStorage.setItem("pgease_owner_splash_done", "1");
    } catch {
      // ignore storage errors
    }
    if (!hydrated) {
      void hydrateAuthStorage().then(() => setHydrated(true));
    }
  }, [visible, hydrated]);

  if (!visible) return null;
  return (
    <AnimatedSplash
      appName="PG Ease Manager"
      tagline="Manage your PG in one app"
      hydrated={hydrated}
      onDone={() => setVisible(false)}
    />
  );
};

const App = () => {
  useEffect(() => {
    setAppStatusBar(true);
    void hydrateTheme();
    void hydrateAuthStorage();
    initPersistentAuthLifecycle();
  }, []);

  return (
  <GlobalErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AppResumeRefresher />
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <FileSavedSheetHost />
        <OfflineScreen />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <OwnerSplashGate />
        <AndroidBackManager />
        <Routes>
          {/* Auth routes (no layout) — logged-in users go to dashboard; app shell shows splash first */}
          {import.meta.env.DEV && <Route path="/__gallery" element={<GalleryPage />} />}
          <Route path="/" element={<PublicAuthGate><Login /></PublicAuthGate>} />
          <Route path="/login" element={<PublicAuthGate><Login /></PublicAuthGate>} />
          <Route path="/signup" element={<PublicAuthGate><Login initialMode="signup" /></PublicAuthGate>} />
          <Route path="/wa/*" element={<WhatsAppRedirectPage />} />
          <Route path="/kyc" element={<TenantExternalRedirect target="/documents" ownerFallback="/tenants/kyc" />} />
          <Route path="/pay" element={<TenantExternalRedirect target="/payments" ownerFallback="/rent-payments" />} />
          <Route path="/checkout" element={<TenantExternalRedirect target="/payments/history" ownerFallback="/rent-payments/history" />} />
          <Route path="/notice" element={<TenantExternalRedirect target="/announcements" ownerFallback="/my-pgs/notices" />} />
          <Route
            element={
              <RequireAuth>
                <AppProvider>
                  <Outlet />
                </AppProvider>
              </RequireAuth>
            }
          >
            <Route path="/onboarding" element={<Onboarding />} />

            {/* App routes (with layout) */}
            <Route
              path="/*"
              element={
                <PermissionProvider>
                  <TutorialProvider>
                    <AppLayout>
                      <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/menu" element={<MobileMenuV2 />} />
                        <Route path="/kpis" element={<Dashboard />} />
                        <Route path="/tenants/add" element={<AddTenantPage />} />
                        <Route path="/tenants/vacant-rooms" element={<Tenants />} />
                        <Route path="/tenants/guests" element={<GuestRequestsPage />} />
                        <Route path="/check-guest-details" element={<Navigate to="/tenants/guests" replace />} />
                        <Route path="/guests" element={<Navigate to="/tenants/guests" replace />} />
                        <Route path="/guest-requests" element={<Navigate to="/tenants/guests" replace />} />
                        <Route path="/operations/guests" element={<Navigate to="/tenants/guests" replace />} />
                        <Route path="/operations/guest-requests" element={<Navigate to="/tenants/guests" replace />} />
                        <Route path="/tenants/kyc" element={<Kyc />} />
                        <Route path="/kyc-queue" element={<Navigate to="/tenants/kyc" replace />} />
                        <Route path="/agreements" element={<Navigate to="/tenants/kyc" replace />} />
                        <Route path="/tenants/notice-period" element={<NoticePeriodPage />} />
                        <Route path="/tenants/notice" element={<NoticePeriodPage />} />
                        <Route path="/tenants/onboarding" element={<NoticePeriodPage />} />
                        <Route path="/notice-period" element={<NoticePeriodPage />} />
                        <Route path="/tenants/:tenantId/journey" element={<TenantJourneyPage />} />
                        <Route path="/tenants/:id/add-dues" element={<AddTenantDuesPage />} />
                        <Route path="/tenants/:tenantId" element={<TenantDetailPage />} />
                        <Route path="/tenants" element={<Tenants />} />
                        <Route path="/leads" element={<LeadsPage />} />
                        <Route path="/my-pgs" element={<MyPGs />} />
                        <Route path="/my-pgs/structure" element={<Structure />} />
                        <Route path="/my-pgs/amenities" element={<AmenitiesPage />} />
                        <Route path="/my-pgs/facilities" element={<AmenitiesPage />} />
                        <Route path="/my-pgs/restrictions" element={<RestrictionsPage />} />
                        <Route path="/my-pgs/wifi" element={<WifiManagementPage />} />
                        <Route path="/my-pgs/notices" element={<PropertyNoticesPage />} />
                        <Route path="/notices" element={<Navigate to="/my-pgs/notices" replace />} />
                        <Route path="/my-pgs/rooms" element={<Structure />} />
                        <Route path="/my-pgs/bank" element={<RequireOwner><BankAccountPage /></RequireOwner>} />
                        <Route path="/my-pgs/bank-account" element={<RequireOwner><BankAccountPage /></RequireOwner>} />
                        <Route path="/bank" element={<RequireOwner><BankAccountPage /></RequireOwner>} />
                        <Route path="/rent-payments" element={<RentPayments />} />
                        <Route path="/finance" element={<Finance />} />
                        <Route path="/payment-approvals" element={<Navigate to="/rent-payments?tab=review" replace />} />
                        <Route path="/rent-payments/approvals" element={<Navigate to="/rent-payments?tab=review" replace />} />
                        <Route path="/rent-payments/reminders" element={<SendRemindersPage />} />
                        <Route path="/rent-payments/history" element={<RentPayments />} />
                        <Route path="/rent-payments/dues" element={<RentPayments />} />
                        <Route path="/staff" element={<Staff />} />
                        <Route path="/complaints" element={<Complaints />} />
                        <Route path="/operations/tools" element={<SprintToolsPage />} />
                        <Route path="/rent-payments/pending" element={<Navigate to="/rent-payments?tab=review" replace />} />
                        <Route path="/group-chat" element={<GroupChatPage />} />
                        <Route path="/chat" element={<GroupChatPage />} />
                        <Route path="/property" element={<Navigate to="/my-pgs" replace />} />
                        <Route path="/operations" element={<Navigate to="/complaints" replace />} />
                        <Route path="/account" element={<Navigate to="/settings" replace />} />
                        <Route path="/staff/roles" element={<Staff />} />
                        <Route path="/expenses" element={<Navigate to="/finance" replace />} />
                        <Route path="/expenses/categories" element={<Navigate to="/finance" replace />} />
                        <Route path="/expenses/monthly" element={<Navigate to="/finance" replace />} />
                        <Route path="/reports" element={<Reports />} />
                        <Route path="/reports/payments" element={<Reports />} />
                        <Route path="/reports/export" element={<Reports />} />
                        <Route path="/plans" element={<RequireOwner><Plans /></RequireOwner>} />
                        <Route path="/subscription" element={<Navigate to="/plans" replace />} />
                        <Route path="/subscription-plans" element={<Navigate to="/plans" replace />} />
                        <Route path="/referrals" element={<RequireOwner><ReferralsPage /></RequireOwner>} />
                        <Route path="/feature-catalogue" element={<FeatureCataloguePage />} />
                        <Route path="/api-catalog" element={<ApiCatalogPage />} />
                        <Route path="/reference/api-catalog" element={<ApiCatalogPage />} />
                        <Route path="/refer-and-earn" element={<RequireOwner><ReferralsPage /></RequireOwner>} />
                        <Route path="/post-pg" element={<PublicListingPage />} />
                        <Route path="/my-pgs/public-listing" element={<PublicListingPage />} />
                        <Route path="/public-listing" element={<PublicListingPage />} />
                        <Route path="/activity-logs" element={isAppShell() ? <Navigate to="/menu" replace /> : <ActivityLogsPage />} />
                        <Route path="/audit-logs" element={isAppShell() ? <Navigate to="/menu" replace /> : <ActivityLogsPage />} />
                        <Route path="/settings/activity-logs" element={isAppShell() ? <Navigate to="/menu" replace /> : <ActivityLogsPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                        <Route path="/settings/payment-kyc" element={<RequireOwner><PaymentKycPage /></RequireOwner>} />
                        <Route path="/settings/gateway-kyc" element={<RequireOwner><PaymentKycPage /></RequireOwner>} />
                        <Route path="/settings/inventory" element={<InventoryManagementPage />} />
                        <Route path="/inventory" element={<InventoryManagementPage />} />
                        <Route path="/notifications" element={<NotificationsPage />} />
                        <Route path="/notifications/preferences" element={<SettingsPage />} />
                        <Route path="/settings/notifications" element={<SettingsPage />} />
                        <Route path="/support" element={<Support />} />
                        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                        <Route path="/terms-and-conditions" element={<TermsConditionsPage />} />
                        <Route path="/contact-us" element={<ContactUsPage />} />
                        <Route path="/team" element={<RequireOwner><TeamIndex /></RequireOwner>} />
                        <Route path="/team/add-staff" element={<RequireOwner><AddStaff /></RequireOwner>} />
                        <Route path="/team/:staffId/permissions" element={<RequireOwner><EditStaffPermissions /></RequireOwner>} />
                        <Route path="/team/permissions" element={<RequireOwner><PermissionsMatrixPage /></RequireOwner>} />
                        <Route path="/team/permissions-matrix" element={<RequireOwner><PermissionsMatrixPage /></RequireOwner>} />
                        <Route path="/settings/permissions" element={<RequireOwner><PermissionsMatrixPage /></RequireOwner>} />
                        <Route path="/food" element={<FoodDiningPage />} />
                        <Route path="/food-menu" element={<Navigate to="/food" replace />} />
                        <Route path="/dining" element={<Navigate to="/food" replace />} />
                        <Route path="/billing" element={<RequireOwner><Plans /></RequireOwner>} />
                        <Route path="/subscription" element={<RequireOwner><Plans /></RequireOwner>} />
                        <Route path="/nightout" element={<NightOutRequestsPage />} />
                        <Route path="/night-out" element={<NightOutRequestsPage />} />
                        <Route path="/tenants/night-out" element={<NightOutRequestsPage />} />
                        <Route path="/operations/night-out" element={<NightOutRequestsPage />} />
                        <Route
                          path="/eviction"
                          element={<FeaturePlaceholder title="Eviction" permission="eviction_approve" />}
                        />
                        <Route
                          path="/refunds"
                          element={<FeaturePlaceholder title="Refunds" permission="refund_add" />}
                        />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </AppLayout>
                  </TutorialProvider>
                </PermissionProvider>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
</GlobalErrorBoundary>
  );
};

export default App;
