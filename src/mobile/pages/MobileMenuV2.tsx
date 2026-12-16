import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { isAppShell } from "@/lib/appShell";
import {
  Bell,
  BookOpen,
  Coins,
  CreditCard,
  Crown,
  FileText,
  Gift,
  HelpCircle,
  History,
  IndianRupee,
  Landmark,
  LogOut,
  Megaphone,
  MessageSquareWarning,
  Moon,
  Package,
  Phone,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  UserCog,
} from "lucide-react";
import { useSupportLinks } from "@/hooks/useSupportLinks";
import { AccountManagerSheet } from "@/components/common/AccountManagerSheet";
import { authStorage, performLogout } from "@/api/http";
import { useApp } from "@/context/AppContext";
import { replayOwnerTour } from "@/components/common/GuidedTour";
import { useEntitlements } from "@/hooks/useEntitlements";
import { usePlansList } from "@/hooks/usePropertyOwnerQueries";
import { usePropertySummary } from "@/mobile/hooks/usePropertySummary";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { tokens, type IconTone } from "@/mobile/tokens";
import { formatKycChip, formatRentAgreementChip } from "@/mobile/utils/headerChips";
import { MobileAppHeader } from "@/mobile/components/ui/MobileHeaders";
import { PageScaffold } from "@/mobile/components/ui/PageScaffold";
import {
  Avatar,
  ConfirmDialog,
  DangerButton,
  ListRow,
  MobileCard,
  SectionHeader,
  StatusChip,
} from "@/mobile/components/ui/Primitives";
import pgeaseIconColor from "@/assets/pgease-icon-color.png";
import { applyTheme } from "@/utils/theme";

export default function MobileMenuV2() {
  const navigate = useNavigate();
  const entitlements = useEntitlements();
  const { selectedPgId, properties } = useApp();
  const { summary } = usePropertySummary(selectedPgId);
  const { isOffline, lastUpdated } = useNetworkStatus();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [managerSheetOpen, setManagerSheetOpen] = useState(false);
  const { manager, hasManager, supportPhoneDisplay } = useSupportLinks();
  const [appVersion, setAppVersion] = useState("1.0.13");
  const [isDark, setIsDark] = useState(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : false,
  );

  useEffect(() => {
    const capApp = (window as any).Capacitor?.Plugins?.App;
    if (capApp?.getInfo) {
      void capApp.getInfo().then((info: { version?: string }) => {
        if (info?.version) setAppVersion(info.version);
      }).catch(() => {});
    }
  }, []);

  const toggleDark = () => {
    const next = !isDark;
    setIsDark(next);
    applyTheme(next ? "dark" : "light");
  };

  const activePgName =
    (Array.isArray(properties) ? properties.find((p) => p.id === selectedPgId)?.name : null) || "this PG";
  const owner = authStorage.getPropertyOwner();
  const ownerName = owner?.name && !owner.name.startsWith("user_") ? owner.name : "PG Owner";
  const rawPhone = String((owner as any)?.phone || (owner as any)?.mobileContactNumber || "").replace(/\D/g, "");
  const ownerPhone = rawPhone.length >= 10 ? `+91 ${rawPhone.slice(-10, -5)} ${rawPhone.slice(-5)}` : "";
  const isDeletionPending = Boolean((owner as any)?.deletionRequestedAt);

  const { data: plansData } = usePlansList();
  const dynamicBedPrice = (() => {
    const first = Array.isArray((plansData as any)?.plans) ? (plansData as any).plans[0] : (plansData as any)?.catalog || plansData;
    const p =
      first?.pricing?.monthly?.pricePerBed ??
      first?.cycles?.monthly?.pricePerBed ??
      first?.pricePerBed ??
      first?.price ??
      null;
    return p != null && Number(p) > 0 ? Number(p) : null;
  })();

  const bedLimit = Number(entitlements.maxBeds || entitlements.bedsUsage?.max || 0);
  const pgBeds = Number(entitlements.totalBedsCreated || summary.totalBeds || 0);
  const isOverBedLimit = bedLimit > 0 && pgBeds > bedLimit;
  const expiryDate = entitlements.planExpiresAt || entitlements.trialExpiresAtDate;
  const expiryStr = expiryDate
    ? expiryDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : null;
  const daysLeft = Math.max(0, Number(entitlements.daysLeft ?? entitlements.daysRemaining ?? 0));

  const planTitle =
    entitlements.planState === "none"
      ? `No active plan for ${activePgName}`
      : entitlements.planState === "expired"
        ? `Plan expired${expiryStr ? ` on ${expiryStr}` : ""}`
        : entitlements.planState === "trial"
          ? `Trial – ${daysLeft} days left`
          : "Your plan is active";

  const planSub =
    entitlements.planState === "none"
      ? dynamicBedPrice
        ? `₹${dynamicBedPrice}/bed/month · Start your plan to use PG Ease`
        : "Start your plan to use PG Ease"
      : entitlements.planState === "expired"
        ? "Renew to continue"
        : entitlements.planState === "trial"
          ? expiryStr
            ? `Ends on ${expiryStr}`
            : "Trial access active"
          : [
              dynamicBedPrice ? `₹${dynamicBedPrice}/bed/month` : null,
              bedLimit > 0 ? `Covers ${bedLimit} beds` : `${pgBeds} beds`,
              expiryStr ? `Renews on ${expiryStr} (${daysLeft} days left)` : null,
              isOverBedLimit ? `Add ${pgBeds - bedLimit} more beds to your plan` : null,
            ]
              .filter(Boolean)
              .join(" · ");

  const planCtaLabel =
    entitlements.planState === "none"
      ? "View plan"
      : entitlements.planState === "expired"
        ? "Renew"
        : isOverBedLimit
          ? "Add beds"
          : "Manage";

  const manageRows: Array<{ title: string; sub: string; tone: IconTone; icon: React.ReactNode; to: string; dangerIcon?: boolean }> = [
    { title: "Staff Management", sub: "Manage your team & roles", tone: "blue", icon: <UserCog className="h-5 w-5" />, to: "/team" },
    { title: "Complaints", sub: "Manage tenant issues", tone: "red", icon: <MessageSquareWarning className="h-5 w-5" />, to: "/complaints", dangerIcon: true },
    { title: "Announcement", sub: "Broadcast updates to all tenants", tone: "violet", icon: <Megaphone className="h-5 w-5" />, to: "/my-pgs/notices" },
    { title: "KYC & Topup Credits", sub: "Buy credits for KYC verifications", tone: "amber", icon: <CreditCard className="h-5 w-5" />, to: "/tenants/kyc" },
    ...(isAppShell()
      ? []
      : [{ title: "Activity Audit Trail", sub: "View system action logs & history", tone: "indigo" as IconTone, icon: <History className="h-5 w-5" />, to: "/activity-logs" }]),
    { title: "Finance", sub: "Monthly income, expenses & net summary", tone: "emerald", icon: <IndianRupee className="h-5 w-5" />, to: "/finance" },
    { title: "Payment Approvals", sub: "Verify tenant Direct UPI & cash claims", tone: "teal", icon: <ShieldCheck className="h-5 w-5" />, to: "/payment-approvals" },
    { title: "Settlement Accounts & UPI", sub: "Bank & UPI for the selected PG", tone: "green", icon: <Landmark className="h-5 w-5" />, to: "/my-pgs/bank" },
    { title: "Expenses", sub: "Track bills & maintenance costs", tone: "rose", icon: <Receipt className="h-5 w-5" />, to: "/expenses" },
    { title: "Inventory & Assets", sub: "Track rooms & appliances", tone: "sky", icon: <Package className="h-5 w-5" />, to: "/settings/inventory" },
    { title: "Refer & Earn", sub: "Invite PG owners to PG Ease", tone: "orange", icon: <Gift className="h-5 w-5" />, to: "/referrals" },
    { title: "Tutorials & Guides", sub: "Learn how to use PG Ease", tone: "emerald", icon: <BookOpen className="h-5 w-5" />, to: "/support" },
    { title: "Settings & Notification Preferences", sub: "Profile, payouts, rules & alerts", tone: "teal", icon: <Settings className="h-5 w-5" />, to: "/settings" },
  ];

  return (
    <PageScaffold
      isOffline={isOffline}
      lastUpdated={lastUpdated}
      header={
        <MobileAppHeader
          title="Account & Settings"
          rightActions={
            <button
              type="button"
              onClick={toggleDark}
              className="h-9 w-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              aria-label="Toggle dark mode"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          }
        />
      }
    >
      <div className="px-4 pt-4 space-y-5">
        {/* Profile + Premium Plan Combined Hero Card */}
        <MobileCard className="p-0 overflow-hidden">
          <button
            type="button"
            onClick={() => navigate("/settings")}
            className="w-full p-4 flex items-center gap-3 text-left cursor-pointer"
          >
            <Avatar name={ownerName} src={(owner as any)?.profilePhotoUrl} size={52} />
            <div className="min-w-0 flex-1">
              <div className="text-[16px] font-semibold text-[var(--ms-ink)] truncate">{ownerName}</div>
              <div className="flex items-center gap-1.5 text-[12px] text-[var(--ms-ink-3)] mt-0.5">
                <Phone className="h-3.5 w-3.5" />
                <span>{ownerPhone || "Owner Account"}</span>
              </div>
              <div className="mt-2 flex flex-col items-stretch gap-1.5">
                <StatusChip
                  className="h-8 w-full min-w-0 justify-start"
                  tone={summary.kycCredits !== undefined && summary.kycCredits <= tokens.lowCreditsThreshold ? "error" : "teal"}
                  icon={<Coins className="h-3 w-3" />}
                  label={formatKycChip(
                    summary.kycCredits,
                    summary.kycCredits !== undefined && summary.kycCredits <= tokens.lowCreditsThreshold,
                  )}
                  onClick={() => navigate("/tenants/kyc?type=kyc")}
                />
                <StatusChip
                  className="h-8 w-full min-w-0 justify-start"
                  tone={summary.kycAgreementCredits !== undefined && summary.kycAgreementCredits <= tokens.lowCreditsThreshold ? "error" : "info"}
                  icon={<ShieldCheck className="h-3 w-3" />}
                  label={formatRentAgreementChip(
                    summary.kycAgreementCredits,
                    summary.kycAgreementCredits !== undefined && summary.kycAgreementCredits <= tokens.lowCreditsThreshold,
                  )}
                  onClick={() => navigate("/tenants/kyc?type=agreement")}
                />
              </div>
            </div>
          </button>

          <div className="ms-premium-gradient text-white px-4 py-3 flex items-center justify-between gap-3">
            {entitlements.isLoading ? (
              <div className="flex items-center justify-between gap-3 w-full animate-pulse">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="h-9 w-9 rounded-full bg-white/15 shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 w-36 rounded bg-white/25" />
                    <div className="h-2.5 w-48 rounded bg-white/15" />
                  </div>
                </div>
                <div className="h-7 w-16 rounded-full bg-white/20 shrink-0" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center shrink-0 text-[var(--ms-premium-gold)]">
                    <Crown className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold truncate text-[var(--ms-premium-gold)]">{planTitle}</div>
                    <div className={`text-[11px] truncate ${entitlements.planState === "active" && daysLeft <= 7 ? "text-amber-300 font-medium" : "text-white/80"}`}>{planSub}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/plans")}
                  className="shrink-0 px-3.5 py-1.5 rounded-full bg-white text-[var(--ms-brand-800)] text-[12px] font-semibold cursor-pointer active:scale-95 transition-transform"
                >
                  {planCtaLabel}
                </button>
              </>
            )}
          </div>
        </MobileCard>

        {/* Manage List */}
        <section className="space-y-2.5">
          <SectionHeader title="Manage" />
          <MobileCard className="p-0 overflow-hidden divide-y divide-[var(--ms-divider)]">
            {manageRows.map((row) => (
              <ListRow
                key={row.title}
                tone={row.tone}
                icon={row.icon}
                title={row.title}
                subtitle={row.sub}
                danger={row.dangerIcon}
                onClick={() => navigate(row.to)}
              />
            ))}
          </MobileCard>
        </section>

        {/* Help & Support List */}
        <section className="space-y-2.5">
          <SectionHeader title="Help & Support" />
          <MobileCard className="p-0 overflow-hidden divide-y divide-[var(--ms-divider)]">
            {hasManager && manager && (
              <ListRow
                tone="violet"
                icon={<UserCheck className="h-5 w-5" />}
                title="Account Manager"
                subtitle={`${manager.name} · Meet & Book Demo`}
                onClick={() => setManagerSheetOpen(true)}
              />
            )}
            <ListRow
              tone="blue"
              icon={<HelpCircle className="h-5 w-5" />}
              title="Help & Support"
              subtitle={`WhatsApp & Call ${supportPhoneDisplay}`}
              onClick={() => navigate("/support")}
            />
            <ListRow
              tone="teal"
              icon={<Sparkles className="h-5 w-5" />}
              title="Replay app tour"
              subtitle="See key shortcuts again"
              onClick={() => {
                replayOwnerTour(owner?.id);
                navigate("/dashboard");
              }}
            />
            <ListRow
              tone="amber"
              icon={<Bell className="h-5 w-5" />}
              title="Notifications"
              subtitle="View alerts & updates"
              onClick={() => navigate("/notifications")}
            />
            <ListRow
              tone="teal"
              icon={<Shield className="h-5 w-5" />}
              title="Privacy Policy (Owners)"
              onClick={() => window.open("https://pgease.com/privacy-policy/owners", "_blank", "noopener,noreferrer")}
            />
            <ListRow
              tone="indigo"
              icon={<FileText className="h-5 w-5" />}
              title="Refund & Cancellation Policy"
              onClick={() => window.open("https://pgease.com/refund-policy/owners", "_blank", "noopener,noreferrer")}
            />
            <ListRow
              tone="indigo"
              icon={<FileText className="h-5 w-5" />}
              title="Contact & Grievance Support"
              onClick={() => window.open("https://pgease.com/contact", "_blank", "noopener,noreferrer")}
            />
            <ListRow
              tone="indigo"
              icon={<FileText className="h-5 w-5" />}
              title="Terms of Service"
              onClick={() => navigate("/terms-conditions")}
            />
            {import.meta.env.DEV && (
              <ListRow
                tone="violet"
                icon={<Crown className="h-5 w-5" />}
                title="UI Component Gallery (Dev)"
                subtitle="Preview Phase 1 design system"
                onClick={() => navigate("/__gallery")}
              />
            )}
            <ListRow
              icon={<Trash2 className="h-5 w-5" />}
              title="Delete Account"
              subtitle={isDeletionPending ? "Request Pending" : "Permanently remove owner account"}
              danger
              onClick={() => navigate("/settings")}
            />
          </MobileCard>
        </section>

        {/* Outlined Logout Button */}
        <DangerButton type="button" onClick={() => setLogoutOpen(true)} className="w-full">
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </DangerButton>

        {/* Branded Footer */}
        <div className="flex flex-col items-center justify-center text-center pt-2 pb-1 gap-1.5">
          <img src={pgeaseIconColor} alt="PG Ease" className="h-10 w-10 rounded-xl shadow-xs bg-white p-0.5" />
          <div className="text-[13px] font-semibold text-[var(--ms-ink)]">PG Ease Owner</div>
          <div className="text-[11px] text-[var(--ms-ink-3)]">
            v{appVersion} · Made with ♥ for PG owners
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        title="Log out of PG Ease?"
        description="You will need to verify your mobile number via OTP to sign back in."
        confirmLabel="Logout"
        destructive
        onConfirm={() => performLogout("manual")}
      />
      <AccountManagerSheet open={managerSheetOpen} onOpenChange={setManagerSheetOpen} />
    </PageScaffold>
  );
}
