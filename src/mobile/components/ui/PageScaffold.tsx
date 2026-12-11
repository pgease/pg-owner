import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { OfflineBanner } from "./MascotStates";
import { PullToRefresh } from "@/components/common/PullToRefresh";

export function PageScaffold({
  header,
  children,
  onRefresh,
  isOffline,
  lastUpdated,
  className,
}: {
  header?: React.ReactNode;
  children: React.ReactNode;
  onRefresh?: () => Promise<unknown> | void;
  isOffline?: boolean;
  lastUpdated?: string | null;
  className?: string;
}) {
  const [refreshing, setRefreshing] = useState(false);

  const triggerRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className={cn("ms-shell ms-chrome-no-select pb-4", className)}>
      {header}
      {isOffline && (
        <OfflineBanner lastUpdated={lastUpdated} onRetry={triggerRefresh} retrying={refreshing} />
      )}
      {onRefresh ? (
        <PullToRefresh onRefresh={triggerRefresh} disabled={Boolean(isOffline)}>
          <div className="ms-anim-tab">{children}</div>
        </PullToRefresh>
      ) : (
        <div className="ms-anim-tab">{children}</div>
      )}
    </div>
  );
}
