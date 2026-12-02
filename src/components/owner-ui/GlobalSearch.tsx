import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BedDouble,
  Clock,
  MessageSquareWarning,
  Search,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { usePermissions } from "@/context/PermissionContext";
import {
  useComplaints,
  usePropertyTenants,
  useRoomsList,
  useStaffList,
} from "@/hooks/usePropertyOwnerQueries";
import { OWNER_NAV_ITEMS } from "@/config/ownerNav";
import { authStorage } from "@/api/http";
import { tenantDisplayName, tenantPhone, tenantRoomNo } from "@/lib/tenantDisplay";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface GlobalSearchResult {
  id: string;
  group: "Actions" | "Tenants" | "Rooms" | "Complaints" | "Staff";
  title: string;
  subtitle?: string;
  route: string;
}

export function filterGlobalSearchResults(params: {
  query: string;
  navItems: typeof OWNER_NAV_ITEMS;
  tenants: any[];
  rooms: any[];
  complaints: any[];
  staff: any[];
  can: (key: string) => boolean;
  isOwner: boolean;
}): GlobalSearchResult[] {
  const q = params.query.trim().toLowerCase();
  if (q.length < 2) return [];

  const results: GlobalSearchResult[] = [];

  for (const item of params.navItems) {
    if (item.ownerOnly && !params.isOwner) continue;
    if (item.permissionKey && !params.can(item.permissionKey)) continue;
    const hay = [item.label, ...item.keywords].join(" ").toLowerCase();
    if (hay.includes(q)) {
      results.push({
        id: `nav:${item.id}`,
        group: "Actions",
        title: item.label,
        subtitle: item.route,
        route: item.route,
      });
    }
  }

  if (params.can("tenant_view")) {
    for (const t of params.tenants) {
      const name = tenantDisplayName(t);
      const phone = tenantPhone(t);
      const room = tenantRoomNo(t);
      const hay = `${name} ${phone} ${room}`.toLowerCase();
      if (hay.includes(q)) {
        const targetId = t.roomTenant?.id || t.id;
        results.push({
          id: `tenant:${targetId}`,
          group: "Tenants",
          title: name,
          subtitle: [room !== "—" ? `Room ${room}` : "", phone !== "—" ? phone : ""].filter(Boolean).join(" · "),
          route: `/tenants/${targetId}`,
        });
      }
      if (results.length >= 30) break;
    }
  }

  if (params.can("room_view")) {
    for (const r of params.rooms) {
      const rn = String(r.roomNumber || r.name || "");
      if (rn.toLowerCase().includes(q)) {
        results.push({
          id: `room:${r.id}`,
          group: "Rooms",
          title: `Room ${rn}`,
          subtitle: r.capacity ? `${r.capacity} beds` : undefined,
          route: "/property/rooms",
        });
      }
      if (results.length >= 40) break;
    }
  }

  if (params.can("complaint_view_all")) {
    for (const c of params.complaints) {
      const hay = `${c.subject || c.title || ""} ${c.tenantName || ""} ${c.roomNumber || ""}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `complaint:${c.id}`,
          group: "Complaints",
          title: String(c.subject || c.title || "Complaint"),
          subtitle: [c.roomNumber ? `Room ${c.roomNumber}` : "", c.tenantName || ""].filter(Boolean).join(" · "),
          route: "/property/complaints",
        });
      }
      if (results.length >= 50) break;
    }
  }

  if (params.isOwner) {
    for (const s of params.staff) {
      const hay = `${s.name || ""} ${s.mobileContactNumber || s.phone || ""} ${s.designation || ""}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `staff:${s.id}`,
          group: "Staff",
          title: String(s.name || "Team Member"),
          subtitle: s.designation || s.mobileContactNumber || "",
          route: "/people/team",
        });
      }
    }
  }

  return results;
}

export const GlobalSearch: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ open, onOpenChange }) => {
  const navigate = useNavigate();
  const { selectedPgId } = useApp();
  const { isOwner, can } = usePermissions();
  const ownerId = authStorage.getPropertyOwner()?.id || "anon";
  const recentKey = `pgease:recent_search:${ownerId}`;

  const [rawQuery, setRawQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(recentKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(rawQuery), 150);
    return () => clearTimeout(t);
  }, [rawQuery]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(true);
      }
    };
    const onOpenEvent = () => onOpenChange(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pgease:open-search", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pgease:open-search", onOpenEvent);
    };
  }, [onOpenChange]);

  const tenantsQuery = usePropertyTenants(open ? selectedPgId : null);
  const roomsQuery = useRoomsList(open ? selectedPgId : null, undefined, undefined, { requireBlockAndFloor: false });
  const complaintsQuery = useComplaints(open ? selectedPgId : null);
  const staffQuery = useStaffList(open && isOwner ? selectedPgId : null);

  const tenants = Array.isArray(tenantsQuery.data) ? tenantsQuery.data : [];
  const roomsRaw: any = roomsQuery.data;
  const rooms = Array.isArray(roomsRaw) ? roomsRaw : Array.isArray(roomsRaw?.rooms) ? roomsRaw.rooms : [];
  const complaintsRaw: any = complaintsQuery.data;
  const complaints = Array.isArray(complaintsRaw) ? complaintsRaw : Array.isArray(complaintsRaw?.complaints) ? complaintsRaw.complaints : [];
  const staffRaw: any = staffQuery.data;
  const staff = Array.isArray(staffRaw) ? staffRaw : Array.isArray(staffRaw?.staff) ? staffRaw.staff : [];

  const results = useMemo(
    () =>
      filterGlobalSearchResults({
        query: debouncedQuery,
        navItems: OWNER_NAV_ITEMS,
        tenants,
        rooms,
        complaints,
        staff,
        can,
        isOwner,
      }),
    [debouncedQuery, tenants, rooms, complaints, staff, can, isOwner],
  );

  const handleSelect = (r: GlobalSearchResult) => {
    const q = rawQuery.trim();
    if (q.length >= 2) {
      const next = [q, ...recent.filter((x) => x !== q)].slice(0, 6);
      setRecent(next);
      try {
        localStorage.setItem(recentKey, JSON.stringify(next));
      } catch {}
    }
    onOpenChange(false);
    setRawQuery("");
    navigate(r.route);
  };

  const groupIcon = (g: GlobalSearchResult["group"]) => {
    if (g === "Tenants") return <Users className="h-4 w-4 text-[var(--brand-600)]" />;
    if (g === "Rooms") return <BedDouble className="h-4 w-4 text-[var(--info-text)]" />;
    if (g === "Complaints") return <MessageSquareWarning className="h-4 w-4 text-[var(--warning-text)]" />;
    if (g === "Staff") return <UserCog className="h-4 w-4 text-[var(--brand-600)]" />;
    return <Search className="h-4 w-4 text-[var(--gray-500)]" />;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="pgease-sheet sm:max-w-lg p-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Search PG Ease</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b border-[var(--table-border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--gray-500)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Search tenants, phone, rooms, complaints, actions..."
            className="w-full bg-transparent text-sm text-[var(--gray-900)] placeholder:text-[var(--gray-400)] focus:outline-none"
          />
          {rawQuery ? (
            <button
              type="button"
              onClick={() => setRawQuery("")}
              aria-label="Clear search"
              className="p-1 text-[var(--gray-500)] hover:text-[var(--gray-900)]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-2">
          {debouncedQuery.trim().length < 2 ? (
            <div className="space-y-2">
              {recent.length > 0 ? (
                <>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gray-500)]">
                      Recent
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecent([]);
                        try {
                          localStorage.removeItem(recentKey);
                        } catch {}
                      }}
                      className="text-[11px] font-medium text-[var(--brand-600)]"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setRawQuery(q)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--table-border)] bg-[var(--table-header-bg)] px-3 py-1 text-xs text-[var(--gray-700)]"
                      >
                        <Clock className="h-3 w-3" />
                        <span>{q}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="py-6 text-center text-xs text-[var(--gray-500)]">
                  Type at least 2 characters to search tenants, rooms, or quick actions.
                </p>
              )}
            </div>
          ) : results.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--gray-500)]">
              No matches found for &ldquo;{debouncedQuery.trim()}&rdquo;.
            </p>
          ) : (
            <div className="space-y-1">
              {results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleSelect(r)}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--table-row-hover)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="shrink-0">{groupIcon(r.group)}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--gray-900)] truncate">{r.title}</div>
                      {r.subtitle ? (
                        <div className="text-[11px] text-[var(--gray-500)] truncate">{r.subtitle}</div>
                      ) : null}
                    </div>
                  </div>
                  <span className="text-[10.5px] font-medium text-[var(--gray-500)] shrink-0">
                    {r.group}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
