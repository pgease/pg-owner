import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { CanAccessPage } from "@/components/PermissionGuard";
import { Button } from "@/components/ui/button";
import { useApp } from "@/context/AppContext";
import { useTenantTimeline } from "@/hooks/usePropertyOwnerQueries";
import type { TenantTimelineFilter, TenantTimelineItem } from "@/api/propertyOwner";
import { SkeletonBlock } from "@/mobile/components/ui/Primitives";
import { MascotEmptyState, MascotErrorState, OfflineBanner } from "@/mobile/components/ui/MascotStates";
import { useNetworkStatus } from "@/mobile/hooks/useNetworkStatus";
import { JourneyHero } from "@/components/tenants/journey/JourneyHero";
import { JourneyFilters } from "@/components/tenants/journey/JourneyFilters";
import { JourneyMonthGroup } from "@/components/tenants/journey/JourneyMonthGroup";

const STRINGS = {
  title: "Journey",
  back: "Back to profile",
  emptyTitle: "No journey events yet",
  emptyDesc: "Rent bills, payments, room moves and complaints will appear here as they happen.",
  errorTitle: "Couldn't load tenant journey",
  loadMore: "Load more",
  loadingMore: "Loading...",
};

export default function TenantJourneyPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const navigate = useNavigate();
  const { selectedPgId } = useApp();
  const { isOffline, lastUpdated } = useNetworkStatus();
  const [filter, setFilter] = useState<TenantTimelineFilter>("all");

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
        : dt.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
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
        <div className="max-w-3xl mx-auto px-4 py-4 sm:py-6 space-y-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/tenants/${tenantId}`)}
              className="-ml-2 gap-1.5 text-[var(--ms-ink-2)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{STRINGS.back}</span>
            </Button>
            {summary?.propertyName && (
              <span className="text-xs text-[var(--ms-ink-3)] truncate ml-auto">
                {summary.propertyName}
              </span>
            )}
          </div>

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

              <JourneyFilters value={filter} onChange={setFilter} counts={counts} />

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
                      onSelectItem={handleSelectItem}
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
    </CanAccessPage>
  );
}
