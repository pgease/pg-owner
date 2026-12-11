import React from "react";
import {
  ArrowRightLeft,
  ChevronRight,
  IndianRupee,
  LogIn,
  LogOut,
  MessageSquareWarning,
  Receipt,
} from "lucide-react";
import type { TenantTimelineItem } from "@/api/propertyOwner";
import { IconTile, StatusChip, type StatusChipTone } from "@/mobile/components/ui/Primitives";
import type { IconTone } from "@/mobile/tokens";
import { formatINR } from "@/mobile/utils/formatters";
import { cn } from "@/lib/utils";

const STATUS_MAP: Record<string, { label: string; tone: StatusChipTone }> = {
  paid: { label: "Paid", tone: "success" },
  due: { label: "Due", tone: "pending" },
  partial: { label: "Partial", tone: "pending" },
  pending_verification: { label: "Under review", tone: "review" },
  rejected: { label: "Rejected", tone: "error" },
};

function getEventIconAndTone(type: string): { icon: React.ReactNode; tone: IconTone } {
  if (type === "money.rent_bill") {
    return { icon: <Receipt className="h-4.5 w-4.5" />, tone: "amber" };
  }
  if (type.startsWith("money.")) {
    return {
      icon: <IndianRupee className="h-4.5 w-4.5" />,
      tone: type === "money.payment_rejected" ? "red" : type === "money.payment_pending" ? "indigo" : "emerald",
    };
  }
  if (type === "stay.joined") {
    return { icon: <LogIn className="h-4.5 w-4.5" />, tone: "teal" };
  }
  if (type === "stay.moved") {
    return { icon: <ArrowRightLeft className="h-4.5 w-4.5" />, tone: "violet" };
  }
  if (type === "stay.notice" || type === "stay.moved_out") {
    return { icon: <LogOut className="h-4.5 w-4.5" />, tone: "orange" };
  }
  return { icon: <MessageSquareWarning className="h-4.5 w-4.5" />, tone: "rose" };
}

function formatOccurredAt(iso: string): string {
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function JourneyEventCard({
  item,
  onSelect,
}: {
  item: TenantTimelineItem;
  onSelect?: (item: TenantTimelineItem) => void;
}) {
  const { icon, tone } = getEventIconAndTone(item.type);
  const chip = item.status ? STATUS_MAP[item.status] : undefined;
  const clickable = Boolean(onSelect && (item.group === "money" || item.group === "complaints"));

  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={() => clickable && onSelect?.(item)}
      className={cn(
        "w-full flex items-start gap-3 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-3.5 text-left transition",
        clickable ? "hover:bg-[var(--ms-page)] active:scale-[0.99] cursor-pointer" : "cursor-default",
      )}
    >
      <IconTile icon={icon} tone={tone} size="md" className="rounded-full" />

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[14px] font-semibold text-[var(--ms-ink)] leading-snug">
            {item.title}
          </p>
          {Number(item.amount) > 0 && (
            <span className="shrink-0 text-[14px] font-bold text-[var(--ms-ink)] tabular-nums">
              {item.amountDirection === "out" ? "-" : ""}
              {formatINR(item.amount)}
            </span>
          )}
        </div>

        {item.subtitle && (
          <p className="text-[12.5px] text-[var(--ms-ink-2)] leading-snug break-words">
            {item.subtitle}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
          <span className="text-[11.5px] text-[var(--ms-ink-3)]">
            {formatOccurredAt(item.occurredAt)}
          </span>
          <div className="flex items-center gap-1.5">
            {chip && <StatusChip label={chip.label} tone={chip.tone} />}
            {clickable && <ChevronRight className="h-3.5 w-3.5 text-[var(--ms-ink-3)]" />}
          </div>
        </div>
      </div>
    </button>
  );
}
