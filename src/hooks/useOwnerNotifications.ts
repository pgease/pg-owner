import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useApp } from "@/context/AppContext";
import { authStorage } from "@/api/http";
import { formatDate } from "@/mobile/utils/formatters";
import {
  getOwnerInAppNotifications,
  markOwnerNotificationRead,
  markAllOwnerNotificationsRead,
} from "@/api/propertyOwner";
import {
  useComplaints,
  useRentCollectionDashboard,
  useGuestRequests,
  useNightOutRequests,
  usePropertyTenants,
} from "@/hooks/usePropertyOwnerQueries";

export type OwnerNotification = {
  id: string;
  propertyId?: string | null;
  propertyName?: string;
  type?: string;
  notificationKey?: string;
  title: string;
  body: string;
  to: string;
  createdAt?: string;
  read: boolean;
  source?: "event" | "live";
};

const READ_KEY = "pgease_notification_read_ids";

function loadReadIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(READ_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveReadIds(ids: Set<string>) {
  try {
    window.localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

export function useOwnerNotifications() {
  const { selectedPgId } = useApp();
  const qc = useQueryClient();
  const [readIds, setReadIds] = useState<Set<string>>(() => loadReadIds());
  const isAuthenticated = authStorage.isLoggedIn();

  const backendQuery = useQuery({
    queryKey: ["owner-notifications", selectedPgId ?? "all"],
    queryFn: async () => {
      try {
        return await getOwnerInAppNotifications(selectedPgId);
      } catch {
        return null;
      }
    },
    enabled: isAuthenticated,
    staleTime: 15_000,
    refetchInterval: 25_000,
    refetchOnWindowFocus: true,
  });

  const complaintsQuery = useComplaints(selectedPgId);
  const rentMonth = new Date().getMonth() + 1;
  const rentYear = new Date().getFullYear();
  const rentDashQuery = useRentCollectionDashboard(selectedPgId, rentMonth, rentYear);
  const guestQuery = useGuestRequests(selectedPgId, "pending");
  const nightOutQuery = useNightOutRequests(selectedPgId, "pending");
  const tenantsQuery = usePropertyTenants(selectedPgId);

  const items = useMemo<OwnerNotification[]>(() => {
    const list: OwnerNotification[] = [];
    const seenIds = new Set<string>();

    // 0. Backend real-time persisted + server-resolved notifications
    const serverItems = backendQuery.data?.data;
    if (Array.isArray(serverItems)) {
      for (const s of serverItems) {
        if (!s?.id || seenIds.has(s.id)) continue;
        seenIds.add(s.id);
        list.push({
          id: s.id,
          propertyId: s.propertyId,
          propertyName: s.propertyName,
          type: s.type,
          notificationKey: s.notificationKey || s.type,
          title: s.title,
          body: s.body || s.message || "",
          to: s.to || "/notifications",
          createdAt: s.createdAt,
          read: Boolean(s.read) || readIds.has(s.id),
          source: s.source || "event",
        });
      }
    }

    // 1. Pending Guest Requests (fallback if backend notification query failed/limited)
    const rawGuests = Array.isArray((guestQuery.data as any)?.data)
      ? (guestQuery.data as any).data
      : Array.isArray(guestQuery.data)
      ? guestQuery.data
      : [];
    for (const g of rawGuests) {
      const id = `guest:${g.id}`;
      if (String(g.status || "").toLowerCase() === "pending" && !seenIds.has(id)) {
        seenIds.add(id);
        list.push({
          id,
          type: "guest_request",
          title: `Guest: ${g.guestName || "Visitor"} (${g.tenant?.name || "Tenant"})`,
          body: `Expected ${g.expectedArrival ? formatDate(g.expectedArrival) : "soon"}`,
          to: "/tenants/guests",
          createdAt: g.createdAt,
          read: readIds.has(id),
          source: "live",
        });
      }
    }

    // 2. Pending Night Out Requests
    const rawNightOuts = Array.isArray((nightOutQuery.data as any)?.data)
      ? (nightOutQuery.data as any).data
      : Array.isArray(nightOutQuery.data)
      ? nightOutQuery.data
      : [];
    for (const n of rawNightOuts) {
      const id = `nightout:${n.id}`;
      if (String(n.status || "").toLowerCase() === "pending" && !seenIds.has(id)) {
        seenIds.add(id);
        list.push({
          id,
          type: "night_out",
          title: `Night Out: ${n.tenant?.name || "Tenant"}`,
          body: n.reason || "Night out request pending approval",
          to: "/tenants/night-out",
          createdAt: n.createdAt,
          read: readIds.has(id),
          source: "live",
        });
      }
    }

    // 3. Tenants Under Notice
    const rawTenants = Array.isArray(tenantsQuery.data) ? tenantsQuery.data : [];
    for (const t of rawTenants) {
      const id = `notice:${t.roomTenant?.id || t.id}`;
      if (t.notice?.isOnNotice && !seenIds.has(id)) {
        seenIds.add(id);
        list.push({
          id,
          type: "notice_period",
          title: `Notice: ${t.name} (Room ${t.room?.roomNumber || "-"})`,
          body: t.notice.vacateOn
            ? `Vacates ${formatDate(t.notice.vacateOn)}`
            : "Under notice period",
          to: "/tenants/notice-period",
          read: readIds.has(id),
          source: "live",
        });
      }
    }

    // 4. Open Complaints
    const openComplaints = (Array.isArray(complaintsQuery.data) ? complaintsQuery.data : []).filter((c) => {
      const status = String((c as { status?: string }).status || "").toLowerCase();
      return status !== "resolved" && status !== "closed";
    });
    for (const c of openComplaints) {
      const id = `complaint:${c.id}`;
      if (!seenIds.has(id)) {
        seenIds.add(id);
        list.push({
          id,
          type: "complaint",
          title: c.subject || c.category || "Open complaint",
          body: "Complaint needs attention",
          to: "/complaints",
          createdAt: (c as any).createdAt,
          read: readIds.has(id),
          source: "live",
        });
      }
    }

    // 5. Unpaid Rent Dues summary
    const unpaidCount = Array.isArray(rentDashQuery.data?.unpaidTenants) ? rentDashQuery.data.unpaidTenants.length : 0;
    if (unpaidCount > 0) {
      const id = `rent-dues:${selectedPgId || "pg"}:${rentMonth}:${rentYear}:${unpaidCount}`;
      if (!seenIds.has(id)) {
        seenIds.add(id);
        list.push({
          id,
          type: "rent_due",
          title: `${unpaidCount} rent ${unpaidCount === 1 ? "due" : "dues"}`,
          body: "Open the rent register",
          to: "/rent-payments/dues",
          read: readIds.has(id),
          source: "live",
        });
      }
    }

    return list;
  }, [
    backendQuery.data,
    complaintsQuery.data,
    rentDashQuery.data,
    guestQuery.data,
    nightOutQuery.data,
    tenantsQuery.data,
    readIds,
    selectedPgId,
    rentMonth,
    rentYear,
  ]);

  const unreadCount = items.filter((item) => !item.read).length;

  const markAllRead = useCallback(() => {
    const next = new Set(readIds);
    items.forEach((item) => next.add(item.id));
    saveReadIds(next);
    setReadIds(next);

    // Persist on backend and update React Query cache optimistically
    qc.setQueryData(["owner-notifications", selectedPgId ?? "all"], (old: any) => {
      if (!old?.data) return old;
      return {
        ...old,
        unreadCount: 0,
        data: old.data.map((d: any) => ({ ...d, read: true })),
      };
    });
    void markAllOwnerNotificationsRead(selectedPgId).catch(() => {});
  }, [items, readIds, qc, selectedPgId]);

  const markRead = useCallback(
    (id: string) => {
      const next = new Set(readIds);
      next.add(id);
      saveReadIds(next);
      setReadIds(next);

      qc.setQueryData(["owner-notifications", selectedPgId ?? "all"], (old: any) => {
        if (!old?.data) return old;
        const data = old.data.map((d: any) => (d.id === id ? { ...d, read: true } : d));
        return {
          ...old,
          unreadCount: data.filter((d: any) => !d.read).length,
          data,
        };
      });
      void markOwnerNotificationRead(id).catch(() => {});
    },
    [readIds, qc, selectedPgId],
  );

  const refetch = useCallback(async () => {
    await backendQuery.refetch();
  }, [backendQuery]);

  return {
    items,
    unreadCount,
    isLoading: backendQuery.isLoading,
    isFetching: backendQuery.isFetching,
    refetch,
    markAllRead,
    markRead,
  };
}
