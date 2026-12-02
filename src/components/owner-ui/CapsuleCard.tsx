import React from "react";
import { cn } from "@/lib/utils";

export interface CapsuleCardProps {
  avatar?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export const CapsuleCard: React.FC<CapsuleCardProps> = ({
  avatar,
  title,
  subtitle,
  badge,
  meta,
  actions,
  onClick,
  className,
}) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "rounded-2xl border border-[var(--table-border)] bg-[var(--table-bg)] p-3.5 transition-colors",
        onClick &&
          "cursor-pointer hover:border-[var(--brand-600)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {avatar ? <div className="shrink-0">{avatar}</div> : null}
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-[var(--gray-900)] truncate">{title}</div>
            {subtitle ? (
              <div className="text-[12px] text-[var(--gray-500)] mt-0.5 truncate">{subtitle}</div>
            ) : null}
          </div>
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>

      {meta ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--gray-600)]">
          {meta}
        </div>
      ) : null}

      {actions ? (
        <div
          className="mt-3 pt-2.5 border-t border-[var(--table-border)] flex flex-wrap items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
};
