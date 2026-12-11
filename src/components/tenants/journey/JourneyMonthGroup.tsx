import type { TenantTimelineItem } from "@/api/propertyOwner";
import { JourneyEventCard } from "./JourneyEventCard";

export function JourneyMonthGroup({
  monthLabel,
  items,
  onSelectItem,
}: {
  monthLabel: string;
  items: TenantTimelineItem[];
  onSelectItem: (item: TenantTimelineItem) => void;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[12.5px] font-bold uppercase tracking-wider text-[var(--ms-ink-3)]">
          {monthLabel}
        </h2>
        <span className="text-[11.5px] text-[var(--ms-ink-3)] tabular-nums">{items.length}</span>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <JourneyEventCard key={item.id} item={item} onSelect={onSelectItem} />
        ))}
      </div>
    </section>
  );
}
