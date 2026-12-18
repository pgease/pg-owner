import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Calendar,
  CheckCheck,
  IndianRupee,
  Megaphone,
  MessageSquareWarning,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useOwnerNotifications } from "@/hooks/useOwnerNotifications";
import { useApp } from "@/context/AppContext";
import type { IconTone } from "@/mobile/tokens";
import {
  BottomSheet,
  FilterChips,
  IconTile,
  MobileCard,
  PrimaryButton,
  SectionHeader,
  StatusChip,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState } from "@/mobile/components/ui/MascotStates";
import { PullToRefresh } from "@/components/common/PullToRefresh";
import { cn } from "@/lib/utils";

function resolveNotificationMeta(item: {
  title: string;
  body: string;
  to?: string;
  type?: string;
  notificationKey?: string;
}): {
  category: "payments" | "complaints" | "kyc" | "tenants" | "system";
  tone: IconTone;
  icon: React.ReactNode;
} {
  const txt = `${item.notificationKey ?? ""} ${item.type ?? ""} ${item.title} ${item.body} ${item.to ?? ""}`.toLowerCase();
  if (txt.includes("rent") || txt.includes("payment") || txt.includes("due") || txt.includes("₹")) {
    return { category: "payments", tone: "green", icon: <IndianRupee className="h-5 w-5" /> };
  }
  if (txt.includes("complaint") || txt.includes("ticket") || txt.includes("issue")) {
    return { category: "complaints", tone: "red", icon: <MessageSquareWarning className="h-5 w-5" /> };
  }
  if (txt.includes("kyc") || txt.includes("aadhaar") || txt.includes("credit")) {
    return { category: "kyc", tone: "amber", icon: <ShieldCheck className="h-5 w-5" /> };
  }
  if (
    txt.includes("tenant") ||
    txt.includes("notice") ||
    txt.includes("move") ||
    txt.includes("guest") ||
    txt.includes("night") ||
    txt.includes("agreement") ||
    txt.includes("room")
  ) {
    return { category: "tenants", tone: "teal", icon: <Users className="h-5 w-5" /> };
  }
  return { category: "system", tone: "violet", icon: <Megaphone className="h-5 w-5" /> };
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { selectedPgId, setSelectedPgId } = useApp();
  const { items, unreadCount, markAllRead, markRead, refetch, isFetching } = useOwnerNotifications();
  const [filter, setFilter] = useState<"all" | "unread" | "payments" | "complaints" | "kyc" | "tenants">("all");
  const [detailItem, setDetailItem] = useState<(typeof items)[number] | null>(null);

  const enriched = useMemo(
    () => items.map((item) => ({ ...item, meta: resolveNotificationMeta(item) })),
    [items],
  );

  const filtered = useMemo(() => {
    return enriched.filter((it) => {
      if (filter === "unread") return !it.read;
      if (filter === "all") return true;
      return it.meta.category === filter;
    });
  }, [enriched, filter]);

  const grouped = useMemo(() => {
    const now = new Date();
    const todayKey = now.toDateString();
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yesterdayKey = yest.toDateString();

    const buckets: Array<{ label: string; items: typeof filtered }> = [
      { label: "Today", items: [] },
      { label: "Yesterday", items: [] },
      { label: "Earlier", items: [] },
    ];
    for (const item of filtered) {
      const d = item.createdAt ? new Date(item.createdAt) : null;
      const key = d && !Number.isNaN(d.getTime()) ? d.toDateString() : "";
      if (key === todayKey) buckets[0].items.push(item);
      else if (key === yesterdayKey) buckets[1].items.push(item);
      else buckets[2].items.push(item);
    }
    return buckets.filter((b) => b.items.length > 0);
  }, [filtered]);

  const handleTap = (item: (typeof enriched)[number]) => {
    markRead(item.id);
    if (item.propertyId && item.propertyId !== selectedPgId) {
      setSelectedPgId(item.propertyId);
    }
    if (item.to) {
      navigate(item.to);
    } else {
      setDetailItem(item);
    }
  };

  return (
    <div className="ms-shell max-w-xl mx-auto px-4 pt-3 pb-10 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate("/notifications/preferences")}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink)] cursor-pointer"
            aria-label="Notification preferences"
            title="Preferences"
          >
            <SlidersHorizontal className="h-4 w-4 text-[var(--ms-brand-text)]" />
          </button>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] text-[var(--ms-ink)] cursor-pointer disabled:opacity-50"
            aria-label="Refresh notifications"
            title="Refresh"
          >
            <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
          </button>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-[var(--ms-brand-50)] text-[var(--ms-brand-text)] text-[12px] font-semibold cursor-pointer"
            aria-label="Mark all read"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark all read ({unreadCount})</span>
          </button>
        )}
      </div>

      <FilterChips
        items={[
          { id: "all", label: "All", count: enriched.length },
          { id: "unread", label: "Unread", count: unreadCount },
          { id: "payments", label: "Payments", count: enriched.filter((i) => i.meta.category === "payments").length },
          { id: "complaints", label: "Complaints", count: enriched.filter((i) => i.meta.category === "complaints").length },
          { id: "kyc", label: "KYC", count: enriched.filter((i) => i.meta.category === "kyc").length },
          { id: "tenants", label: "Tenants", count: enriched.filter((i) => i.meta.category === "tenants").length },
        ]}
        value={filter}
        onChange={(v) => setFilter(v as typeof filter)}
      />

      <PullToRefresh onRefresh={async () => { await refetch(); }}>
      {filtered.length === 0 ? (
        <MobileCard>
          <MascotEmptyState
            variant="empty"
            size="md"
            title="You are all caught up"
            message="No alerts right now. Rent dues, KYC updates, and complaints will appear here."
          />
        </MobileCard>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <section key={group.label} className="space-y-2.5">
              <div className="sticky top-2 z-10 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ms-border)] bg-[var(--ms-card)] px-3 py-1 text-[11px] font-semibold text-[var(--ms-ink-2)] shadow-xs">
                  <Calendar className="h-3.5 w-3.5 text-[#008080]" />
                  <span>{group.label}</span>
                </span>
              </div>
              <div className="space-y-2.5">
                {group.items.map((item) => (
                  <MobileCard
                    key={item.id}
                    onClick={() => handleTap(item)}
                    className={cn(
                      "p-3.5 flex items-start gap-3 active:scale-[0.99] transition-transform",
                      !item.read && "border-l-4 border-l-[#008080] bg-teal-50/70",
                    )}
                  >
                    <IconTile icon={item.meta.icon} tone={item.meta.tone} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14px] font-semibold text-[var(--ms-ink)] leading-snug">{item.title}</p>
                        {!item.read && <span className="h-2 w-2 rounded-full bg-[var(--ms-brand-600)] shrink-0 mt-1.5" />}
                      </div>
                      <p className="text-[12px] text-[var(--ms-ink-2)] mt-0.5 line-clamp-2">{item.body}</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <StatusChip label={item.meta.category} tone="info" />
                          {item.propertyName && item.propertyName !== "All PGs" && (
                            <span className="text-[10.5px] italic text-[var(--ms-ink-3)] truncate">{item.propertyName}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.createdAt && (
                            <span className="text-[10.5px] text-[var(--ms-ink-3)] tabular-nums">
                              {new Date(item.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              markRead(item.id);
                              setDetailItem(item);
                            }}
                            className="text-[11px] font-semibold text-[var(--ms-brand-text)] cursor-pointer"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    </div>
                  </MobileCard>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      </PullToRefresh>

      <BottomSheet open={Boolean(detailItem)} onClose={() => setDetailItem(null)} title="Notification Details">
        {detailItem && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <IconTile
                icon={resolveNotificationMeta(detailItem).icon}
                tone={resolveNotificationMeta(detailItem).tone}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-[16px] font-semibold text-[var(--ms-ink)]">{detailItem.title}</h4>
                <p className="text-[13px] text-[var(--ms-ink-2)] mt-1 leading-relaxed">{detailItem.body}</p>
              </div>
            </div>
            {detailItem.to && (
              <PrimaryButton
                type="button"
                className="w-full"
                onClick={() => {
                  const target = detailItem.to;
                  if (detailItem.propertyId && detailItem.propertyId !== selectedPgId) {
                    setSelectedPgId(detailItem.propertyId);
                  }
                  setDetailItem(null);
                  navigate(target);
                }}
              >
                Open Record
              </PrimaryButton>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
