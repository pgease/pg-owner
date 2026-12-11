import type { TenantTimelineFilter, TenantTimelineResponse } from "@/api/propertyOwner";
import { cn } from "@/lib/utils";

const STRINGS: Record<TenantTimelineFilter, string> = {
  all: "All",
  money: "Money",
  stay: "Stay",
  complaints: "Complaints",
};

const ORDER: TenantTimelineFilter[] = ["all", "money", "stay", "complaints"];

export function JourneyFilters({
  value,
  onChange,
  counts,
}: {
  value: TenantTimelineFilter;
  onChange: (next: TenantTimelineFilter) => void;
  counts?: TenantTimelineResponse["counts"];
}) {
  return (
    <div
      role="tablist"
      aria-label="Timeline filter"
      className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
    >
      {ORDER.map((key) => {
        const active = value === key;
        const count = counts?.[key];
        return (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-medium shrink-0 transition cursor-pointer",
              active
                ? "border-[var(--brand-600)] bg-[var(--brand-600)] text-white shadow-xs font-semibold"
                : "border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink-2)] hover:border-[var(--brand-600)]",
            )}
          >
            <span>{STRINGS[key]}</span>
            {typeof count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.2 text-[11px] font-semibold tabular-nums",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-[var(--ms-page)] text-[var(--ms-ink-3)]",
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
