import { useState, useMemo, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Menu,
  Building2,
  ChevronDown,
  Check,
  Plus,
  LogOut,
  Globe,
  Sun,
  Moon,
  User,
  Sparkles,
  ShieldCheck,
  Search,
  Bell,
  Command,
  HelpCircle,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApp } from "@/context/AppContext";
import { authStorage, performLogout } from "@/api/http";
import { useTutorials } from "@/context/TutorialContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useSubscriptionAccess } from "@/hooks/useSubscriptionAccess";
import { useOwnerNotifications } from "@/hooks/useOwnerNotifications";
import { useThemeMode } from "@/hooks/useThemeMode";
import pgeaseIconColor from "@/assets/pgease-icon-color.png";
import { cn } from "@/lib/utils";
import { TrialExpiredGateModal } from "@/components/common/TrialExpiredGateModal";
import { EditProfileModal } from "@/components/settings/EditProfileModal";

interface AppHeaderProps {
  onMenuToggle: () => void;
  onSidebarToggle?: () => void;
  isSidebarCollapsed?: boolean;
}

const AppHeader = ({ onMenuToggle, onSidebarToggle, isSidebarCollapsed }: AppHeaderProps) => {
  const { properties, selectedPgId, setSelectedPgId, language, setLanguage, setIsPgSwitcherOpen } = useApp();
  const navigate = useNavigate();
  const { openYouTubeTutorial, currentRouteTutorialKey } = useTutorials();
  const entitlements = useEntitlements();
  const subAccess = useSubscriptionAccess();
  const { isDark, setIsDark } = useThemeMode();
  const [trialExpiredOpen, setTrialExpiredOpen] = useState(false);

  const openGlobalSearch = () => {
    window.dispatchEvent(new CustomEvent("pgease:open-search"));
  };

  const list = properties;
  const selectedPg = useMemo(
    () => (Array.isArray(list) ? list.find((p) => p.id === selectedPgId) : null),
    [list, selectedPgId],
  );

  const [owner, setOwner] = useState(() => authStorage.getPropertyOwner());
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  useEffect(() => {
    const handleOwnerUpdate = () => {
      setOwner(authStorage.getPropertyOwner());
    };
    const handleOpenEditProfile = () => {
      setEditProfileOpen(true);
    };
    window.addEventListener("pgease-owner-updated", handleOwnerUpdate);
    window.addEventListener("pgease-auth-token-updated", handleOwnerUpdate);
    window.addEventListener("open-edit-profile", handleOpenEditProfile);
    return () => {
      window.removeEventListener("pgease-owner-updated", handleOwnerUpdate);
      window.removeEventListener("pgease-auth-token-updated", handleOwnerUpdate);
      window.removeEventListener("open-edit-profile", handleOpenEditProfile);
    };
  }, []);

  const { items: notificationItems, unreadCount, markRead, markAllRead } = useOwnerNotifications();

  const handleLogout = () => {
    performLogout();
  };

  const handleAddProperty = () => {
    if (subAccess.isExpired) {
      setTrialExpiredOpen(true);
    } else {
      navigate("/my-pgs/structure");
    }
  };

  const ownerName = owner?.name && !owner.name.startsWith("user_") ? owner.name : "PG Owner";
  const rawPhone = String((owner as any)?.phone || (owner as any)?.mobileContactNumber || "").replace(/\D/g, "");
  const formattedPhone = rawPhone.length >= 10 ? `+91 ${rawPhone.slice(-10, -5)} ${rawPhone.slice(-5)}` : "";
  const initials = (ownerName || "O").trim().slice(0, 2).toUpperCase();

  // Single source of truth for plan badge (Item F: no free trial promotion)
  const planChip = (() => {
    if (entitlements.isLoading) return null;
    if (entitlements.isExpired) {
      return {
        label: "Plan Required",
        tone: "text-white bg-rose-500/30 border-rose-400/50 hover:bg-rose-500/40",
      };
    }
    const days = Math.max(0, entitlements.daysRemaining);
    const daysLabel = `${days} ${days === 1 ? "day" : "days"} left`;
    if (entitlements.isTrial) {
      return {
        label: days > 0 ? `Access · ${daysLabel}` : "Plan Required",
        tone: "text-amber-200 bg-amber-400/20 border-amber-300/40 hover:bg-amber-400/30 shadow-xs",
      };
    }
    if (entitlements.isPro) {
      return {
        label: days > 0 ? `Pro · ${daysLabel}` : "Pro Plan",
        tone: "text-emerald-100 bg-emerald-400/25 border-emerald-300/40 hover:bg-emerald-400/35 shadow-xs",
      };
    }
    return {
      label: "Active Plan",
      tone: "text-teal-100 bg-white/10 border-white/20 hover:bg-white/20",
    };
  })();

  return (
    <>
      {/* Header bar: fixed at the top of the app container, never scrolls */}
      <header className="pgease-app-header hidden md:block h-[64px] shrink-0 bg-gradient-to-r from-[#005555] via-[#005050] to-[#004848] text-white select-none z-20">
        <div className="flex h-full items-center justify-between gap-1.5 sm:gap-4 px-2.5 sm:px-6">
          {/* Left section: Mobile menu + Mobile property switcher + Desktop sidebar toggle */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0">
            {/* Desktop / Tablet Sidebar Toggle */}
            {onSidebarToggle ? (
              <button
                type="button"
                onClick={onSidebarToggle}
                className="hidden md:flex items-center justify-center h-9 w-9 rounded-xl text-teal-100 hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer border border-white/10"
                aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                <Menu className="h-4 w-4" />
              </button>
            ) : null}

            {/* Mobile-only menu toggle */}
            <button
              type="button"
              onClick={onMenuToggle}
              className="rounded-xl p-2 text-teal-100 hover:bg-white/10 hover:text-white md:hidden transition-colors shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile-only brand & property switcher (O1) */}
            <div className="flex items-center md:hidden min-w-0">
              <button
                type="button"
                onClick={() => setIsPgSwitcherOpen(true)}
                className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold truncate cursor-pointer transition-colors max-w-[140px] sm:max-w-[200px]"
              >
                <div className="h-6 w-6 rounded-full bg-white flex items-center justify-center p-0.5 shrink-0">
                  <img src={pgeaseIconColor} alt="PG Ease" className="h-full w-full object-contain" />
                </div>
                <span className="truncate max-w-[70px] xs:max-w-[95px] sm:max-w-[130px]">
                  {selectedPg ? selectedPg.name : "My PG"}
                </span>
                <ChevronDown className="h-3 w-3 text-teal-200 shrink-0" />
              </button>
            </div>
          </div>

          {/* Center section: Search Bar -> Opens Quick Command Palette on Click (hidden on small mobile to avoid crushing the header) */}
          <div className="hidden sm:flex flex-1 max-w-md mx-2 sm:mx-6 justify-center min-w-0">
            <button
              type="button"
              onClick={openGlobalSearch}
              className="group flex items-center justify-between gap-2.5 bg-black/25 hover:bg-black/35 focus:bg-black/45 border border-white/20 hover:border-teal-300 rounded-full px-4 py-2 w-full text-xs text-white shadow-inner transition-all ring-1 ring-teal-400/25 hover:ring-teal-400/50 cursor-pointer text-left min-w-0"
              title="Click or press ⌘K to open global search"
            >
              <div className="flex items-center gap-2.5 text-teal-100/80 group-hover:text-white transition-colors truncate min-w-0">
                <Search className="h-3.5 w-3.5 text-teal-200 shrink-0" />
                <span className="text-xs truncate">Search tenants, rooms, dues, quick actions...</span>
              </div>
              <kbd className="hidden md:inline-flex items-center gap-0.5 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-teal-200 border border-white/15 shrink-0 group-hover:bg-white/20 group-hover:text-white">
                <Command className="h-3 w-3" /> K
              </kbd>
            </button>
          </div>

          {/* Right section: Action Buttons & User Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Mobile-only Quick Search Button */}
            <button
              type="button"
              onClick={openGlobalSearch}
              className="sm:hidden h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-all shadow-xs cursor-pointer shrink-0"
              aria-label="Open search"
              title="Search"
            >
              <Search className="h-4 w-4 text-teal-200" />
            </button>
            {/* Plan Badge Pill */}
            {planChip ? (
              <button
                type="button"
                onClick={() => navigate("/plans")}
                className={cn(
                  "hidden xl:inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-black border transition-all hover:scale-105 cursor-pointer shadow-xs",
                  planChip.tone,
                )}
                title="View plans & billing"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{planChip.label}</span>
              </button>
            ) : null}

            {/* YouTube Tutorial Quick Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => void openYouTubeTutorial(currentRouteTutorialKey)}
                  className="hidden lg:flex h-9 items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 text-xs font-bold text-white transition-all hover:scale-105 shadow-xs cursor-pointer"
                  aria-label="Watch video tutorial on YouTube"
                >
                  <svg
                    className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
                      fill="#FF0000"
                    />
                    <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FFFFFF" />
                  </svg>
                  <span className="hidden xl:inline">Tutorial</span>
                </button>
              </TooltipTrigger>
              <TooltipContent className="text-xs bg-slate-900 text-white border-slate-700">
                Watch step-by-step video guide on YouTube
              </TooltipContent>
            </Tooltip>

            {/* Help Center (Canonical: https://help.pgease.com) */}
            <Tooltip>
              <TooltipTrigger asChild>
                <a
                  href="https://help.pgease.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 text-xs font-bold text-white transition-all hover:scale-105 shadow-xs shrink-0 cursor-pointer"
                  aria-label="PG Ease Help & Documentation Center"
                >
                  <HelpCircle className="h-4 w-4 text-teal-200" />
                  <span>Help</span>
                </a>
              </TooltipTrigger>
              <TooltipContent className="text-xs bg-slate-900 text-white border-slate-700">
                PG Ease Help & Guides (help.pgease.com)
              </TooltipContent>
            </Tooltip>

            {/* Notifications Bell [🔔] */}
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-all shadow-xs hover:scale-105 cursor-pointer shrink-0"
                      aria-label="View notifications"
                    >
                      <Bell className="h-4 w-4 text-teal-200 hover:text-white" />
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-4 text-center shadow-xs">
                          {unreadCount > 9 ? "9+" : unreadCount}
                        </span>
                      )}
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent className="text-xs bg-slate-900 text-white border-slate-700">
                  Notifications
                </TooltipContent>
              </Tooltip>
              <DropdownMenuContent
                align="end"
                className="w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl p-3 shadow-2xl border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 z-50"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Notifications</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold text-slate-400">{unreadCount} unread</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[10px] font-semibold text-[#008080] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>
                {unreadCount === 0 ? (
                <div className="py-6 px-4 text-center">
                  <div className="h-10 w-10 rounded-full bg-teal-50 dark:bg-teal-950/40 text-[#008080] dark:text-teal-300 flex items-center justify-center mx-auto mb-2">
                    <Bell className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">All caught up!</p>
                  <p className="text-[11px] text-slate-500 mt-1">No unread alerts or notifications right now.</p>
                </div>
                ) : (
                <div className="py-2 space-y-1 max-h-72 overflow-y-auto">
                  {notificationItems
                    .filter((n) => !n.read)
                    .slice(0, 5)
                    .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        markRead(item.id);
                        if (item.propertyId && item.propertyId !== selectedPgId) {
                          setSelectedPgId(item.propertyId);
                        }
                        navigate(item.to || "/notifications");
                      }}
                      className="w-full text-left px-2 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-2">{item.body}</p>
                    </button>
                  ))}
                </div>
                )}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate("/notifications")}
                    className="text-xs font-bold text-[#008080] dark:text-teal-300 hover:underline py-1 cursor-pointer"
                  >
                    View all
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/settings/notifications")}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:underline py-1 cursor-pointer"
                  >
                    Preferences
                  </button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Ease Buddy AI Trigger (Rentok Mascot Style in top bar!) */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("open-ease-buddy"))}
                  className="relative group p-0.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 hover:border-emerald-300 transition-all shadow-md shrink-0 cursor-pointer"
                  aria-label="Open Ease Buddy AI"
                >
                  <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-teal-600 text-white ring-2 ring-emerald-400 group-hover:scale-105 transition-transform">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-700 ring-2 ring-slate-900" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="text-xs bg-slate-900 text-white border-slate-700">
                Ask Ease Buddy AI operational questions
              </TooltipContent>
            </Tooltip>

            {/* Rentok-style User Avatar Pill (Solid circular with initial or photo) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-black text-xs sm:text-sm flex items-center justify-center ring-2 ring-white/50 shadow-md hover:scale-105 transition-all select-none cursor-pointer shrink-0 overflow-hidden"
                  aria-label="Account menu"
                  title={ownerName}
                >
                  {owner?.profilePhotoUrl || (owner as any)?.photoUrl ? (
                    <img
                      src={owner?.profilePhotoUrl || (owner as any)?.photoUrl}
                      alt={ownerName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-68 max-w-[calc(100vw-1.5rem)] rounded-2xl p-2 shadow-2xl border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <DropdownMenuLabel className="font-normal p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl mb-1 border border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#008080] to-[#005e5e] text-white font-black text-xs flex items-center justify-center shadow-xs ring-2 ring-[#008080]/20 overflow-hidden">
                      {owner?.profilePhotoUrl || (owner as any)?.photoUrl ? (
                        <img
                          src={owner?.profilePhotoUrl || (owner as any)?.photoUrl}
                          alt={ownerName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initials
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                        {ownerName}
                      </p>
                      {formattedPhone && (
                        <p className="truncate text-[11px] font-semibold text-[#008080] dark:text-teal-300 leading-tight mt-0.5 tabular-nums">
                          {formattedPhone}
                        </p>
                      )}
                      {owner?.email ? (
                        <p className="truncate text-[10.5px] text-slate-500 leading-tight mt-0.5">
                          {owner.email}
                        </p>
                      ) : null}
                      <span className="inline-block mt-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 text-[#008080] dark:text-teal-300 border border-teal-200/60 dark:border-teal-800/60">
                        {entitlements.planDisplayName}
                      </span>
                    </div>
                  </div>
                </DropdownMenuLabel>

                <div className="space-y-0.5 pt-1">
                  <DropdownMenuItem
                    onClick={() => setEditProfileOpen(true)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <User className="h-4 w-4 text-[#008080]" />
                    <span>Edit Profile (Name & Email)</span>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={() => navigate("/settings")}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#008080]" />
                    <span>Business Settings & Rules</span>
                  </DropdownMenuItem>

                  {/* Theme Switcher inside menu for mobile convenience */}
                  <DropdownMenuItem
                    onClick={() => setIsDark((v) => !v)}
                    className="sm:hidden flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {isDark ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-teal-600" />}
                      <span>Appearance</span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {isDark ? "Dark Mode" : "Light Mode"}
                    </span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800 my-1" />

                  <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Globe className="h-3 w-3" /> Language
                  </div>

                  <DropdownMenuItem
                    onClick={() => setLanguage("en-US")}
                    className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <span>English</span>
                    {language === "en-US" ? (
                      <Check className="h-4 w-4 text-[#008080] font-bold" />
                    ) : null}
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={() => setLanguage("hi-IN")}
                    className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <span>हिन्दी</span>
                    {language === "hi-IN" ? (
                      <Check className="h-4 w-4 text-[#008080] font-bold" />
                    ) : null}
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800 my-1" />

                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Log Out</span>
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <TrialExpiredGateModal
        open={trialExpiredOpen}
        onOpenChange={setTrialExpiredOpen}
        featureName="Add New Property"
      />
      <EditProfileModal open={editProfileOpen} onOpenChange={setEditProfileOpen} />
    </>
  );
};

export default AppHeader;
