import React from "react";
import { cn } from "@/lib/utils";

export interface SummaryStripItem {
  id: string;
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  tone?: "default" | "brand" | "success" | "warning" | "error";
  onClick?: () => void;
}

const VALUE_TONE: Record<NonNullable<SummaryStripItem["tone"]>, string> = {
  default: "text-[var(--gray-900)]",
  brand: "text-[var(--brand-600)]",
  success: "text-[var(--success-text)]",
  warning: "text-[var(--warning-text)]",
  error: "text-[var(--error-text)]",
};

export const SummaryStrip: React.FC<{
  items: SummaryStripItem[];
  className?: string;
}> = ({ items, className }) => {
  return (
    <div
      data-no-swipe="true"
      className={cn(
        "flex items-stretch gap-2.5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory pb-1 no-scrollbar",
        className,
      )}
    >
      {items.map((item) => {
        const Wrapper = item.onClick ? "button" : "div";
        return (
          <Wrapper
            key={item.id}
            type={item.onClick ? "button" : undefined}
            onClick={item.onClick}
            className={cn(
              "snap-start shrink-0 min-w-[132px] rounded-2xl border border-[var(--table-border)] bg-[var(--table-bg)] px-3.5 py-2.5 text-left",
              item.onClick && "cursor-pointer hover:border-[var(--brand-600)]",
            )}
          >
            <div className="text-[11px] font-medium text-[var(--gray-500)] whitespace-nowrap">
              {item.label}
            </div>
            <div
              className={cn(
                "mt-0.5 text-[16px] font-bold tabular-nums whitespace-nowrap",
                VALUE_TONE[item.tone || "default"],
              )}
            >
              {item.value}
            </div>
            {item.sublabel ? (
              <div className="text-[10.5px] text-[var(--gray-400)] whitespace-nowrap mt-0.5">
                {item.sublabel}
              </div>
            ) : null}
          </Wrapper>
        );
      })}
    </div>
  );
};
