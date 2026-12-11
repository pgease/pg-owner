import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, ChevronRight, LogOut, MapPin, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { usePermissions } from "@/context/PermissionContext";
import { authStorage, performLogout } from "@/api/http";
import { useEntitlements } from "@/hooks/useEntitlements";
import { OWNER_DRAWER_GROUPS, filterOwnerDrawerGroups } from "@/lib/ownerDrawerNav";
import { useOverlayHistory } from "@/lib/useOverlayHistory";
import { ConfirmDialog } from "@/mobile/components/ui/Primitives";
import { cn } from "@/lib/utils";

interface OwnerDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenSwitcher: () => void;
}

export const OwnerDrawer: React.FC<OwnerDrawerProps> = ({ open, onClose, onOpenSwitcher }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { properties, selectedPgId } = useApp();
  const { can, isOwner } = usePermissions();
  const entitlements = useEntitlements();

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const drawerRef = useRef<HTMLElement | null>(null);
  const prevPathRef = useRef(location.pathname);

  const owner = authStorage.getPropertyOwner() as Record<string, unknown> | null;
  const ownerName = String(owner?.name || (isOwner ? "PG Owner" : "Staff Member"));
  const ownerPhone = String(owner?.mobileContactNumber || owner?.phone || "").trim();
  const ownerEmail = String(owner?.email || "").trim();
  const contactLine = ownerEmail || ownerPhone;
  const ownerPhoto = String(owner?.profilePicture || owner?.avatar || owner?.photoUrl || "").trim();

  const initials = ownerName
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "PG";

  const selectedPg = Array.isArray(properties)
    ? properties.find((p) => p.id === selectedPgId)
    : undefined;
  const pgRec = selectedPg as unknown as Record<string, unknown> | undefined;
  const pgCity = String(
    pgRec?.cityName || pgRec?.city || (typeof pgRec?.city === "object" && pgRec?.city ? (pgRec.city as { name?: string }).name : "") || "",
  ).trim();

  useEffect(() => {
    setImgError(false);
  }, [ownerPhoto]);

  // Close drawer when navigating to another route
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      if (open) onClose();
    }
  }, [location.pathname, open, onClose]);

  // Android hardware back closes drawer instead of exiting route
  useOverlayHistory(open, onClose);

  // Escape key & focus trap + scroll lock while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const asideEl = drawerRef.current;
    const focusTimer = setTimeout(() => {
      const firstFocusable = asideEl?.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      firstFocusable?.focus();
    }, 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && asideEl) {
        const focusables = Array.from(
          asideEl.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  const groups = useMemo(
    () =>
      filterOwnerDrawerGroups(OWNER_DRAWER_GROUPS, {
        isOwner,
        can,
        canUseFeature: (key) => entitlements.hasFeature(key),
      }),
    [isOwner, can, entitlements],
  );

  const handleNavigate = (to: string) => {
    onClose();
    navigate(to);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Overlay scrim */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-in drawer panel */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Owner navigation menu"
        className="relative z-50 flex h-full w-[84%] max-w-[340px] flex-col bg-[var(--ms-page)] dark:bg-[#0B1220] text-[var(--ms-ink)] shadow-2xl overflow-hidden"
      >
        {/* Teal Gradient Header with curved bottom-right corner */}
        <div
          className="relative bg-gradient-to-br from-[#008080] via-[#006F6F] to-[#005252] px-4 pb-4 text-white rounded-br-[28px] shrink-0 shadow-md"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {ownerPhoto && !imgError ? (
                <img
                  src={ownerPhoto}
                  alt={ownerName}
                  onError={() => setImgError(true)}
                  className="h-12 w-12 shrink-0 rounded-full object-cover border-2 border-white/35 bg-white/15"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 text-white font-bold text-base border-2 border-white/30">
                  {initials}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-white truncate leading-tight">
                  {ownerName}
                </h3>
                {pgCity && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-white/90 truncate max-w-full">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{pgCity}</span>
                  </p>
                )}
                {contactLine && (
                  <p className="text-[11.5px] text-white/80 truncate mt-0.5">{contactLine}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 border border-white/20 text-white hover:bg-white/25 transition-colors cursor-pointer"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Active PG Switcher Row */}
          <div className="mt-3.5 rounded-xl bg-white/12 p-2.5 backdrop-blur-xs border border-white/20">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/20 text-white">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">
                    {selectedPg?.name ?? "Select Property"}
                  </p>
                  {selectedPg?.address && (
                    <p className="text-[10.5px] text-white/80 truncate">{selectedPg.address}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSwitcher();
                }}
                className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#008080] hover:bg-teal-50 shadow-xs transition-colors cursor-pointer"
              >
                Switch
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable 3-Group Soft Rows */}
        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5" aria-label="Menu sections">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ms-ink-3)]">
                {group.title}
              </p>
              <div className="space-y-1.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    location.pathname === item.to ||
                    (item.to !== "/dashboard" && location.pathname.startsWith(`${item.to}/`));

                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => handleNavigate(item.to)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-colors cursor-pointer",
                        isActive
                          ? "bg-[var(--ms-brand-50)] dark:bg-teal-950/50 border-[var(--ms-brand-100)] dark:border-teal-800 text-[var(--ms-brand-text)] dark:text-teal-300 font-semibold"
                          : "bg-[var(--ms-card)] dark:bg-[#111827] border-[var(--ms-border)] dark:border-slate-800 text-[var(--ms-ink)] dark:text-slate-100 hover:bg-[var(--ms-raised)]",
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className={cn(
                            "h-8 w-8 rounded-xl flex items-center justify-center shrink-0",
                            isActive
                              ? "bg-[#008080] text-white"
                              : "bg-[var(--ms-page)] dark:bg-slate-800 text-[var(--ms-brand-600)] dark:text-teal-300",
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-[13.5px] font-medium truncate">{item.label}</span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Pinned Dark-Red Logout Footer */}
        <div
          className="border-t border-[var(--ms-border)] dark:border-slate-800 p-3.5 bg-[var(--ms-card)] dark:bg-[#0F172A] shrink-0"
          style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" }}
        >
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-3 px-4 text-[13px] font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] active:scale-[0.99] transition-all cursor-pointer shadow-xs"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        title="Logout from account?"
        description="You will be signed out of PG Ease Manager on this device."
        confirmLabel="Logout"
        destructive
        onConfirm={() => {
          setLogoutOpen(false);
          onClose();
          performLogout();
        }}
      />
    </div>
  );
};
