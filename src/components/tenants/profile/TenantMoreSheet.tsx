import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRightLeft,
  Bell,
  CalendarClock,
  ChevronRight,
  FileSignature,
  FileText,
  History,
  Link2,
  Megaphone,
  MessageSquare,
  Pencil,
  Plus,
  Route,
  ShieldCheck,
  Trash2,
  UserMinus,
  Zap,
} from "lucide-react";
import { BottomSheet, IconTile } from "@/mobile/components/ui/Primitives";
import type { IconTone } from "@/mobile/tokens";
import type { TenantActionItem } from "./types";

const HOVER_ARM_DISTANCE_PX = 10;

type HoverPoint = { x: number; y: number };

/** CSS :hover paints whichever row the sheet opens under. Arm only after the pointer moves. */
export function pointerArmsHover(
  armed: boolean,
  origin: HoverPoint | null,
  event: { pointerType: string; clientX: number; clientY: number },
): { armed: boolean; origin: HoverPoint | null; active: boolean } {
  if (event.pointerType === "touch") {
    return { armed, origin, active: false };
  }
  if (armed) return { armed: true, origin, active: true };
  if (!origin) {
    return {
      armed: false,
      origin: { x: event.clientX, y: event.clientY },
      active: false,
    };
  }
  const dx = event.clientX - origin.x;
  const dy = event.clientY - origin.y;
  if (dx * dx + dy * dy < HOVER_ARM_DISTANCE_PX * HOVER_ARM_DISTANCE_PX) {
    return { armed: false, origin, active: false };
  }
  return { armed: true, origin, active: true };
}

function useMoreSheetHover(open: boolean) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const armedRef = useRef(false);
  const originRef = useRef<HoverPoint | null>(null);

  useEffect(() => {
    armedRef.current = false;
    originRef.current = null;
    setHoveredId((current) => (current == null ? current : null));
    if (!open) return;

    const onMove = (event: PointerEvent) => {
      const next = pointerArmsHover(armedRef.current, originRef.current, event);
      armedRef.current = next.armed;
      originRef.current = next.origin;
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [open]);

  return (id: string) => ({
    "data-tenant-more-action": id,
    "data-highlighted": hoveredId === id ? "true" : "false",
    onPointerEnter: (event: React.PointerEvent<HTMLButtonElement>) => {
      if (!armedRef.current || event.pointerType === "touch") return;
      setHoveredId(id);
    },
    onPointerMove: (event: React.PointerEvent<HTMLButtonElement>) => {
      const next = pointerArmsHover(armedRef.current, originRef.current, event);
      armedRef.current = next.armed;
      originRef.current = next.origin;
      if (!next.active) return;
      setHoveredId(id);
    },
    onPointerLeave: () => {
      setHoveredId((current) => (current === id ? null : current));
    },
  });
}

const STRINGS = {
  moreActions: "More actions",
  quickActions: "Actions",
};

export function getTenantActionMeta(actionId: string): {
  icon: React.ReactNode;
  tileTone: IconTone;
} {
  switch (actionId) {
    case "journey":
      return { icon: <Route className="h-4.5 w-4.5" />, tileTone: "teal" };
    case "whatsapp_message":
      return { icon: <MessageSquare className="h-4.5 w-4.5" />, tileTone: "emerald" };
    case "push_message":
      return { icon: <Bell className="h-4.5 w-4.5" />, tileTone: "sky" };
    case "send_notice":
      return { icon: <Megaphone className="h-4.5 w-4.5" />, tileTone: "indigo" };
    case "send_rent_reminder":
    case "send_kyc_reminder":
    case "send_agreement_reminder":
      return { icon: <MessageSquare className="h-4.5 w-4.5" />, tileTone: "green" };
    case "share_payment_link":
      return { icon: <Link2 className="h-4.5 w-4.5" />, tileTone: "blue" };
    case "add_dues":
      return { icon: <Plus className="h-4.5 w-4.5" />, tileTone: "amber" };
    case "add_electricity":
      return { icon: <Zap className="h-4.5 w-4.5" />, tileTone: "orange" };
    case "id_proof_kyc":
      return { icon: <ShieldCheck className="h-4.5 w-4.5" />, tileTone: "teal" };
    case "preview_agreement":
      return { icon: <FileText className="h-4.5 w-4.5" />, tileTone: "indigo" };
    case "shift_room":
      return { icon: <ArrowRightLeft className="h-4.5 w-4.5" />, tileTone: "violet" };
    case "give_notice":
      return { icon: <CalendarClock className="h-4.5 w-4.5" />, tileTone: "amber" };
    case "edit_tenant":
      return { icon: <Pencil className="h-4.5 w-4.5" />, tileTone: "blue" };
    case "activity_log":
      return { icon: <History className="h-4.5 w-4.5" />, tileTone: "teal" };
    case "mark_left":
      return { icon: <UserMinus className="h-4.5 w-4.5" />, tileTone: "amber" };
    case "delete_tenant":
      return { icon: <Trash2 className="h-4.5 w-4.5" />, tileTone: "red" };
    default:
      return { icon: <FileSignature className="h-4.5 w-4.5" />, tileTone: "teal" };
  }
}

export function TenantMoreSheet({
  open,
  onClose,
  tenantName,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  tenantName: string;
  actions: TenantActionItem[];
}) {
  const rowHoverProps = useMoreSheetHover(open);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`${STRINGS.moreActions} · ${tenantName}`}
    >
      <div className="divide-y divide-[var(--ms-divider)] -mx-4 px-4">
        {actions.map((item) => {
          const { icon, tileTone } = getTenantActionMeta(item.id);
          const isDestructive = item.tone === "destructive";
          return (
            <button
              key={item.id}
              type="button"
              {...rowHoverProps(item.id)}
              onClick={() => {
                onClose();
                item.onSelect();
              }}
              className="w-full flex items-center gap-3 py-3 text-left bg-transparent -mx-2 px-2 rounded-xl transition-colors cursor-pointer data-[highlighted=true]:bg-[var(--ms-page)] active:bg-[var(--ms-page)]"
            >
              <IconTile icon={icon} tone={tileTone} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p
                    className={
                      isDestructive
                        ? "text-[14px] font-semibold text-[var(--ms-error)] truncate"
                        : "text-[14px] font-medium text-[var(--ms-ink)] truncate"
                    }
                  >
                    {item.label}
                  </p>
                  {item.badge && (
                    <span className="rounded-full bg-[var(--ms-success-bg)] text-[var(--ms-success)] px-2 py-0.5 text-[10px] font-semibold shrink-0">
                      {item.badge}
                    </span>
                  )}
                </div>
                {item.subtitle && (
                  <p className="text-[12px] text-[var(--ms-ink-3)] truncate mt-0.5">
                    {item.subtitle}
                  </p>
                )}
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
}

export function MobileMoreActionList({
  actions,
}: {
  actions: TenantActionItem[];
}) {
  if (actions.length === 0) return null;
  return (
    <div className="ms-card p-3 space-y-1">
      <p className="px-1.5 pb-1 text-[12px] font-semibold uppercase tracking-wider text-[var(--ms-ink-3)]">
        {STRINGS.quickActions}
      </p>
      <div className="space-y-1.5">
        {actions.map((item) => {
          const { icon, tileTone } = getTenantActionMeta(item.id);
          const isDestructive = item.tone === "destructive";
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onSelect}
              className="w-full flex items-center gap-3 rounded-xl border border-[var(--ms-divider)] bg-[var(--ms-page)]/60 px-3 py-2.5 text-left hover:bg-[var(--ms-page)] active:scale-[0.99] transition cursor-pointer"
            >
              <IconTile icon={icon} tone={tileTone} size="sm" />
              <div className="min-w-0 flex-1">
                <p
                  className={
                    isDestructive
                      ? "text-[13.5px] font-semibold text-[var(--ms-error)] truncate"
                      : "text-[13.5px] font-medium text-[var(--ms-ink)] truncate"
                  }
                >
                  {item.label}
                </p>
                {item.subtitle && (
                  <p className="text-[11.5px] text-[var(--ms-ink-3)] truncate">
                    {item.subtitle}
                  </p>
                )}
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--ms-ink-3)] shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
