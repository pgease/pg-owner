import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionTabItem {
  id: string;
  label: string;
  route: string;
  count?: number;
  locked?: boolean;
  hidden?: boolean;
  render: () => React.ReactNode;
}

export interface SectionTabsProps {
  tabs: SectionTabItem[];
  activeId?: string;
  onTabChange?: (tab: SectionTabItem) => void;
  onLockedClick?: (tab: SectionTabItem) => void;
  rightSlot?: React.ReactNode;
  className?: string;
}

/**
 * Gesture arbitration helper: returns true when a touch gesture starts inside
 * a horizontally scrollable element (table, summary strip, bed grid, chart)
 * or an explicit [data-no-swipe] container so tab swipe does not hijack it.
 */
export function shouldIgnoreHorizontalSwipe(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-no-swipe='true'], .pgease-table-scroll, table")) {
    return true;
  }
  let el: Element | null = target;
  while (el && el !== document.body) {
    const style = window.getComputedStyle(el);
    const overflowX = style.overflowX;
    if (
      (overflowX === "auto" || overflowX === "scroll") &&
      el.scrollWidth > el.clientWidth + 4
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export const SectionTabs: React.FC<SectionTabsProps> = ({
  tabs,
  activeId,
  onTabChange,
  onLockedClick,
  rightSlot,
  className,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  const visibleTabs = tabs.filter((t) => !t.hidden);
  const resolvedId =
    activeId ||
    visibleTabs.find((t) => location.pathname === t.route || location.pathname.startsWith(`${t.route}/`))?.id ||
    visibleTabs[0]?.id ||
    "";

  const [visitedIds, setVisitedIds] = useState<Set<string>>(() => new Set(resolvedId ? [resolvedId] : []));
  const headerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const touchStart = useRef<{ x: number; y: number; ignore: boolean } | null>(null);

  useEffect(() => {
    if (resolvedId) {
      setVisitedIds((prev) => {
        if (prev.has(resolvedId)) return prev;
        const next = new Set(prev);
        next.add(resolvedId);
        return next;
      });
      const btn = tabRefs.current[resolvedId];
      if (btn && typeof btn.scrollIntoView === "function") {
        btn.scrollIntoView({ behavior: "auto", inline: "center", block: "nearest" });
      }
    }
  }, [resolvedId]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof document === "undefined") return;
    const updateHeight = () => {
      const h = el.getBoundingClientRect().height;
      document.documentElement.style.setProperty("--section-tabs-h", `${Math.round(h)}px`);
    };
    updateHeight();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateHeight) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      document.documentElement.style.setProperty("--section-tabs-h", "0px");
    };
  }, []);

  const selectTab = (tab: SectionTabItem) => {
    if (tab.locked) {
      onLockedClick?.(tab);
      return;
    }
    if (onTabChange) {
      onTabChange(tab);
    } else if (location.pathname !== tab.route) {
      navigate(tab.route, { replace: true });
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStart.current = {
      x: t.clientX,
      y: t.clientY,
      ignore: shouldIgnoreHorizontalSwipe(e.target),
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || start.ignore || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.35) return;

    const unlocked = visibleTabs.filter((x) => !x.locked);
    const idx = unlocked.findIndex((x) => x.id === resolvedId);
    if (idx === -1) return;
    const nextIdx = dx < 0 ? idx + 1 : idx - 1;
    if (nextIdx >= 0 && nextIdx < unlocked.length) {
      selectTab(unlocked[nextIdx]);
    }
  };

  if (visibleTabs.length === 0) return null;

  return (
    <TabsPrimitive.Root
      value={resolvedId}
      onValueChange={(nextId) => {
        const found = visibleTabs.find((t) => t.id === nextId);
        if (found) selectTab(found);
      }}
      className={cn("w-full", className)}
    >
      <div
        ref={headerRef}
        className="sticky top-0 z-20 border-b border-[var(--table-border)] bg-[var(--table-bg)]/95 backdrop-blur-xs"
      >
        <div className="flex items-center justify-between gap-2 px-3 md:px-4">
          <TabsPrimitive.List
            data-no-swipe="true"
            className="flex items-center gap-1 overflow-x-auto overscroll-x-contain snap-x no-scrollbar py-1.5"
          >
            {visibleTabs.map((tab) => {
              const active = tab.id === resolvedId;
              return (
                <TabsPrimitive.Trigger
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[tab.id] = node;
                  }}
                  value={tab.id}
                  onClick={(e) => {
                    if (tab.locked) {
                      e.preventDefault();
                      onLockedClick?.(tab);
                    }
                  }}
                  className={cn(
                    "snap-start shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 min-h-[38px] text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus)]",
                    active
                      ? "bg-[var(--brand-600)] text-white font-semibold"
                      : "text-[var(--gray-600)] hover:bg-[var(--table-row-hover)] hover:text-[var(--gray-900)]",
                  )}
                >
                  {tab.locked ? <Lock className="h-3 w-3 shrink-0" aria-hidden /> : null}
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" ? (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.2 text-[10.5px] font-bold tabular-nums",
                        active
                          ? "bg-white/20 text-white"
                          : "bg-[var(--table-header-bg)] text-[var(--table-header-text)]",
                      )}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </TabsPrimitive.Trigger>
              );
            })}
          </TabsPrimitive.List>
          {rightSlot ? <div className="shrink-0 flex items-center gap-1.5">{rightSlot}</div> : null}
        </div>
      </div>

      <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} className="w-full">
        {visibleTabs.map((tab) => {
          const isCurrent = tab.id === resolvedId;
          const hasVisited = visitedIds.has(tab.id);
          return (
            <TabsPrimitive.Content
              key={tab.id}
              value={tab.id}
              forceMount
              hidden={!isCurrent}
              className={cn(!isCurrent && "hidden", "focus-visible:outline-none")}
            >
              {hasVisited ? tab.render() : null}
            </TabsPrimitive.Content>
          );
        })}
      </div>
    </TabsPrimitive.Root>
  );
};
