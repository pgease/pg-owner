import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { CanAccessPage } from "@/components/PermissionGuard";
import { Button } from "@/components/ui/button";
import { useApp } from "@/context/AppContext";
import { formatMonth } from "@/mobile/utils/formatters";
import { useTenantTimeline } from "@/hooks/usePropertyOwnerQueries";
import type { TenantTimelineFilter, TenantTimelineItem } from "@/api/propertyOwner";
import {
  ActiveFilterPills,
  BottomSheet,
  DatePill,
  FilterButton,
  PrimaryButton,
  SkeletonBlock,
} from "@/mobile/components/ui/Primitives";
import { formatINR } from "@/mobile/utils/formatters";
import { MascotEmptyState, MascotErrorState, OfflineBanner } from "@/mobile/components/ui/MascotStates";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { JourneyHero } from "@/components/tenants/journey/JourneyHero";
import { JourneyMonthGroup } from "@/components/tenants/journey/JourneyMonthGroup";

const STRINGS = {
  title: "Journey",
  emptyTitle: "No journey events yet",
  emptyDesc: "Rent bills, payments, room moves and complaints will appear here as they happen.",
  errorTitle: "Couldn't load tenant journey",
  loadMore: "Load more",
  loadingMore: "Loading...",
};

const FILTER_OPTIONS: Array<{ id: TenantTimelineFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "money", label: "Money" },
  { id: "stay", label: "Stay" },
  { id: "complaints", label: "Complaints" },
];

export default function TenantJourneyPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const navigate = useNavigate();
  const { selectedPgId } = useApp();
  const { isOffline, lastUpdated } = useNetworkStatus();
  const [filter, setFilter] = useState<TenantTimelineFilter>("all");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<TenantTimelineItem | null>(null);

  const timelineQuery = useTenantTimeline(selectedPgId, tenantId, filter, 30);

  const firstPage = timelineQuery.data?.pages?.[0];
  const summary = firstPage?.summary;
  const counts = firstPage?.counts;

  const allItems = useMemo(
    () => (timelineQuery.data?.pages ?? []).flatMap((p) => p.items || []),
    [timelineQuery.data],
  );

  const monthGroups = useMemo(() => {
    const groups: Array<{ monthLabel: string; items: TenantTimelineItem[] }> = [];
    const indexByKey = new Map<string, number>();

    for (const item of allItems) {
      const dt = new Date(item.occurredAt);
      const monthLabel = isNaN(dt.getTime())
        ? "Earlier"
        : formatMonth(dt.getMonth() + 1, dt.getFullYear());
      let idx = indexByKey.get(monthLabel);
      if (idx === undefined) {
        idx = groups.length;
        indexByKey.set(monthLabel, idx);
        groups.push({ monthLabel, items: [] });
      }
      groups[idx].items.push(item);
    }
    return groups;
  }, [allItems]);

  const handleSelectItem = (item: TenantTimelineItem) => {
    if (item.group === "complaints") {
      navigate("/complaints");
      return;
    }
    if (item.type === "money.payment_pending" || item.type === "money.payment_rejected") {
      navigate("/payment-approvals");
      return;
    }
    if (item.type === "money.payment") {
      navigate("/rent-payments");
      return;
    }
    if (item.type === "money.rent_bill" || item.type === "money.due_added") {
      navigate(`/tenants/${tenantId}`);
    }
  };

  return (
    <CanAccessPage permission="tenant_view">
      <div className="min-h-screen bg-[var(--ms-page)] pb-24">
        <div className="w-full px-4 py-3 sm:py-6 md:max-w-3xl md:mx-auto space-y-4">
          {isOffline && (
            <OfflineBanner
              lastUpdated={lastUpdated}
              onRetry={() => void timelineQuery.refetch()}
              retrying={timelineQuery.isRefetching}
            />
          )}

          {timelineQuery.isLoading ? (
            <div className="space-y-4">
              <SkeletonBlock className="h-44 rounded-[22px]" />
              <div className="flex gap-2">
                <SkeletonBlock className="h-9 w-20 rounded-full" />
                <SkeletonBlock className="h-9 w-24 rounded-full" />
                <SkeletonBlock className="h-9 w-20 rounded-full" />
              </div>
              <SkeletonBlock className="h-24 rounded-2xl" />
              <SkeletonBlock className="h-24 rounded-2xl" />
            </div>
          ) : timelineQuery.isError ? (
            <MascotErrorState
              title={STRINGS.errorTitle}
              message={(timelineQuery.error as any)?.message}
              onRetry={() => timelineQuery.refetch()}
            />
          ) : (
            <>
              {summary && <JourneyHero summary={summary} />}

              <div className="flex items-center justify-between gap-2">
                <ActiveFilterPills
                  pills={
                    filter !== "all"
                      ? [
                          {
                            id: filter,
                            label: FILTER_OPTIONS.find((f) => f.id === filter)?.label || filter,
                            onRemove: () => setFilter("all"),
                          },
                        ]
                      : []
                  }
                />
                <FilterButton
                  activeCount={filter !== "all" ? 1 : 0}
                  onClick={() => setFilterSheetOpen(true)}
                  className="ml-auto"
                />
              </div>

              {monthGroups.length === 0 ? (
                <MascotEmptyState
                  variant="empty"
                  title={STRINGS.emptyTitle}
                  message={STRINGS.emptyDesc}
                />
              ) : (
                <div className="space-y-5">
                  {monthGroups.map((grp) => (
                    <JourneyMonthGroup
                      key={grp.monthLabel}
                      monthLabel={grp.monthLabel}
                      items={grp.items}
                      onSelectItem={(item) => setSelectedEvent(item)}
                    />
                  ))}
                </div>
              )}

              {timelineQuery.hasNextPage && (
                <div className="flex justify-center pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => timelineQuery.fetchNextPage()}
                    disabled={timelineQuery.isFetchingNextPage}
                    className="min-w-[140px]"
                  >
                    {timelineQuery.isFetchingNextPage ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                        {STRINGS.loadingMore}
                      </>
                    ) : (
                      STRINGS.loadMore
                    )}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filter Sheet */}
      <BottomSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter journey"
      >
        <div className="space-y-2">
          {FILTER_OPTIONS.map((opt) => {
            const countVal = counts ? (counts as any)[opt.id] : undefined;
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFilter(opt.id);
                  setFilterSheetOpen(false);
                }}
                className={`w-full flex items-center justify-between px-4 h-12 rounded-2xl border text-[14px] font-medium cursor-pointer ${
                  active
                    ? "bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] border-[var(--ms-brand-600-a40)]"
                    : "bg-[var(--ms-card)] text-[var(--ms-ink)] border-[var(--ms-border)]"
                }`}
              >
                <span>
                  {opt.label}
                  {countVal !== undefined ? ` (${countVal})` : ""}
                </span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </BottomSheet>

      {/* Event Detail Sheet */}
      <BottomSheet
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title || "Activity details"}
        footer={
          selectedEvent ? (
            <PrimaryButton
              type="button"
              className="w-full"
              onClick={() => {
                const ev = selectedEvent;
                setSelectedEvent(null);
                handleSelectItem(ev);
              }}
            >
              Open related screen
            </PrimaryButton>
          ) : undefined
        }
      >
        {selectedEvent && (
          <div className="space-y-3 text-[13.5px]">
            <DatePill date={selectedEvent.occurredAt} />
            {selectedEvent.subtitle && (
              <p className="text-[var(--ms-ink-2)]">{selectedEvent.subtitle}</p>
            )}
            {(selectedEvent as any).amount !== undefined && (selectedEvent as any).amount !== null && (
              <div className="flex items-center justify-between pt-2 border-t border-[var(--ms-divider)]">
                <span className="text-[var(--ms-ink-3)]">Amount</span>
                <span className="font-semibold tabular-nums text-[var(--ms-ink)]">
                  {formatINR((selectedEvent as any).amount)}
                </span>
              </div>
            )}
          </div>
        )}
      </BottomSheet>
    </CanAccessPage>
  );
}
