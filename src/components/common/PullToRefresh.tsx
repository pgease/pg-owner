import React from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { cn } from "@/lib/utils";

export function PullToRefresh({
  onRefresh,
  disabled = false,
  header,
  children,
  className,
}: {
  onRefresh: () => Promise<unknown>;
  disabled?: boolean;
  header?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const { containerRef, pullDistance, isRefreshing, readyToRefresh, statusMessage } =
    usePullToRefresh({
      onRefresh,
      disabled,
    });

  const showIndicator = pullDistance > 6 || isRefreshing || Boolean(statusMessage);

  return (
    <div ref={containerRef} className={cn("overscroll-y-contain", className)}>
      {header}
      {showIndicator && (
        <div
          aria-live="polite"
          style={{
            height: isRefreshing ? 46 : statusMessage ? 36 : Math.min(96, pullDistance),
          }}
          className="flex items-center justify-center overflow-hidden transition-[height] duration-150 ease-out"
        >
          {statusMessage ? (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium shadow-xs",
                statusMessage.isError
                  ? "bg-[var(--ms-error-bg)] text-[var(--ms-error)] border-[var(--ms-error-border)]"
                  : "bg-[var(--ms-card)] text-[var(--ms-ink-2)] border-[var(--ms-border)]",
              )}
            >
              {statusMessage.text}
            </span>
          ) : isRefreshing ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--ms-card)] border border-[var(--ms-border)] px-3 py-1.5 shadow-xs text-[12px] font-medium text-[var(--ms-ink-2)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--ms-brand-text)]" />
              <span>Refreshing…</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ms-card)] border border-[var(--ms-border)] px-3 py-1 text-[11.5px] text-[var(--ms-ink-3)] shadow-xs">
              <ArrowDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-150 text-[var(--ms-brand-text)]",
                  readyToRefresh && "rotate-180",
                )}
              />
              <span>{readyToRefresh ? "Release to refresh" : "Pull to refresh"}</span>
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
