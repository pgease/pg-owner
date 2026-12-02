import React from "react";
import { AlertCircle, CheckCircle2, Clock, Info, MinusCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusTone = "success" | "warning" | "error" | "info" | "neutral" | "brand";

const TONE_MAP: Record<StatusTone, { cls: string; Icon: React.ComponentType<{ className?: string }> }> = {
  success: {
    cls: "bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]",
    Icon: CheckCircle2,
  },
  warning: {
    cls: "bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning-border)]",
    Icon: Clock,
  },
  error: {
    cls: "bg-[var(--error-bg)] text-[var(--error-text)] border-[var(--error-border)]",
    Icon: AlertCircle,
  },
  info: {
    cls: "bg-[var(--info-bg)] text-[var(--info-text)] border-[var(--info-border)]",
    Icon: Info,
  },
  neutral: {
    cls: "bg-[var(--neutral-bg)] text-[var(--neutral-text)] border-[var(--neutral-border)]",
    Icon: MinusCircle,
  },
  brand: {
    cls: "bg-[var(--brand-50)] text-[var(--brand-700)] border-[var(--brand-100)]",
    Icon: Info,
  },
};

export interface StatusPillProps {
  tone?: StatusTone;
  label: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  tone = "neutral",
  label,
  icon,
  className,
}) => {
  const { cls, Icon } = TONE_MAP[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap",
        cls,
        className,
      )}
    >
      {icon !== undefined ? icon : <Icon className="h-3 w-3 shrink-0" aria-hidden />}
      <span>{label}</span>
    </span>
  );
};
