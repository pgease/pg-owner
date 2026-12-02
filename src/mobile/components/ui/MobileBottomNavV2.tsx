import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, Home, Sparkles, Users, Wallet } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { usePropertySummary } from "@/mobile/hooks/usePropertySummary";
import { cn } from "@/lib/utils";
import { shouldHideMobileTabBar } from "@/lib/mobileRoutes";
import { safeAddCapacitorListener } from "@/lib/appShell";

export type PrimaryTabId = "home" | "money" | "ai" | "people" | "property";

export function resolveActiveTab(pathname: string): PrimaryTabId {
  if (pathname === "/" || pathname === "/dashboard" || pathname === "/kpis") return "home";
  if (
    pathname.startsWith("/money") ||
    pathname.startsWith("/rent-payments") ||
    pathname.startsWith("/expenses") ||
    pathname.startsWith("/reports") ||
    pathname.startsWith("/bank") ||
    pathname.startsWith("/my-pgs/bank")
  ) {
    return "money";
  }
  if (
    pathname.startsWith("/people") ||
    pathname.startsWith("/tenants") ||
    pathname.startsWith("/leads") ||
    pathname.startsWith("/team") ||
    pathname.startsWith("/staff")
  ) {
    return "people";
  }
  if (
    pathname.startsWith("/property") ||
    pathname.startsWith("/my-pgs") ||
    pathname.startsWith("/post-pg") ||
    pathname.startsWith("/public-listing") ||
    pathname.startsWith("/complaints") ||
    pathname.startsWith("/food") ||
    pathname.startsWith("/nightout")
  ) {
    return "property";
  }
  return "home";
}

async function triggerLightHaptic() {
  try {
    const Haptics = (window as any).Capacitor?.Plugins?.Haptics;
    if (Haptics?.impact) {
      await Haptics.impact({ style: "LIGHT" });
    }
  } catch {
    // ignore on web
  }
}

export function MobileBottomNavV2() {
  const location = useLocation();
  const navigate = useNavigate();
  const { selectedPgId } = useApp();
  const { summary } = usePropertySummary(selectedPgId);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const kb = (window as any).Capacitor?.Plugins?.Keyboard;
    let cancelled = false;
    let showHandle: { remove?: () => void } | null = null;
    let hideHandle: { remove?: () => void } | null = null;

    (async () => {
      const s = await safeAddCapacitorListener(kb, "keyboardWillShow", () => setKeyboardOpen(true));
      if (cancelled) s?.remove?.();
      else showHandle = s;

      const h = await safeAddCapacitorListener(kb, "keyboardWillHide", () => setKeyboardOpen(false));
      if (cancelled) h?.remove?.();
      else hideHandle = h;
    })();

    const vv = window.visualViewport;
    const initialH = window.innerHeight;
    const onResize = () => {
      if (!vv) return;
      setKeyboardOpen(vv.height < initialH * 0.75);
    };
    vv?.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      showHandle?.remove?.();
      hideHandle?.remove?.();
      vv?.removeEventListener("resize", onResize);
    };
  }, []);

  if (shouldHideMobileTabBar(location.pathname) || keyboardOpen) return null;

  const activeTab = resolveActiveTab(location.pathname);

  const sideTabs: Array<{
    id: Exclude<PrimaryTabId, "ai">;
    label: string;
    to: string;
    icon: React.ElementType;
    badgeCount?: number;
    badgeBg?: string;
  }> = [
    { id: "home", label: "Home", to: "/dashboard", icon: Home },
    {
      id: "money",
      label: "Money",
      to: "/money/dues",
      icon: Wallet,
      badgeCount: summary.unpaidTenantsCount > 0 ? summary.unpaidTenantsCount : undefined,
      badgeBg: "bg-[var(--ms-error-icon)]",
    },
    {
      id: "people",
      label: "People",
      to: "/people/tenants",
      icon: Users,
      badgeCount: summary.kycPendingTenants > 0 ? summary.kycPendingTenants : undefined,
      badgeBg: "bg-[var(--ms-pending-icon)]",
    },
    { id: "property", label: "Property", to: "/property/rooms", icon: Building2 },
  ];

  const handleTap = (tab: (typeof sideTabs)[number]) => {
    void triggerLightHaptic();
    if (activeTab === tab.id) {
      if (location.pathname !== tab.to) {
        navigate(tab.to);
      } else {
        const scroller = document.getElementById("main-content");
        scroller?.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }
    navigate(tab.to);
  };

  const handleOpenAi = () => {
    void triggerLightHaptic();
    window.dispatchEvent(new CustomEvent("pgease:open-ai"));
  };

  const renderTab = (tab: (typeof sideTabs)[number]) => {
    const Icon = tab.icon;
    const active = activeTab === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        onClick={() => handleTap(tab)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex flex-col items-center justify-center gap-0.5 cursor-pointer min-w-[72px] min-h-[44px]",
          active ? "text-[var(--brand-600)]" : "text-[var(--gray-500)]",
        )}
      >
        <div className="relative">
          <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.75} />
          {tab.badgeCount !== undefined && (
            <span
              className={cn(
                "absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] font-bold text-white flex items-center justify-center tabular-nums",
                tab.badgeBg || "bg-[var(--brand-600)]",
              )}
            >
              {tab.badgeCount > 99 ? "99+" : tab.badgeCount}
            </span>
          )}
        </div>
        <span className={cn("text-[11px] leading-tight", active ? "font-semibold" : "font-medium")}>
          {tab.label}
        </span>
        {active ? (
          <span className="absolute bottom-1 h-0.5 w-6 rounded-full bg-[var(--brand-600)]" />
        ) : null}
      </button>
    );
  };

  return (
    <nav
      aria-label="Primary Bottom Navigation"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-[var(--ms-card)] border-t border-[var(--ms-border)] shadow-[0_-4px_16px_rgba(0,0,0,0.05)] ms-chrome-no-select"
    >
      <div className="grid grid-cols-5 h-16 items-center">
        {renderTab(sideTabs[0])}
        {renderTab(sideTabs[1])}

        {/* Centre raised AI button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={handleOpenAi}
            aria-label="Open Ease Buddy AI"
            className="-mt-4 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-600)] text-white shadow-lg border-4 border-[var(--ms-card)] active:scale-95 transition-transform">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-[10.5px] font-semibold text-[var(--brand-600)] leading-none">
              AI
            </span>
          </button>
        </div>

        {renderTab(sideTabs[2])}
        {renderTab(sideTabs[3])}
      </div>
    </nav>
  );
}
