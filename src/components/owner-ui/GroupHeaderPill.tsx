import React from "react";
import { cn } from "@/lib/utils";

export const GroupHeaderPill: React.FC<{
  label: React.ReactNode;
  right?: React.ReactNode;
  sticky?: boolean;
  className?: string;
}> = ({ label, right, sticky = false, className }) => {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 py-1.5",
        sticky && "sticky top-[var(--section-tabs-h,0px)] z-10 bg-[var(--ms-page,var(--gray-50))]/95 backdrop-blur-xs",
        className,
      )}
    >
      <span className="inline-flex items-center rounded-full border border-[var(--table-border)] bg-[var(--table-header-bg)] px-3 py-1 text-[11.5px] font-semibold text-[var(--table-header-text)]">
        {label}
      </span>
      {right ? <div className="text-[12px] font-semibold text-[var(--gray-600)] tabular-nums">{right}</div> : null}
    </div>
  );
};
