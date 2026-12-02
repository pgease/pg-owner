import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IndianRupee, MessageCircle, Search } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useRentCollectionDashboard } from "@/hooks/usePropertyOwnerQueries";
import { formatINR } from "@/mobile/utils/formatters";
import {
  CapsuleCard,
  EntityEmptyState,
  GroupHeaderPill,
  StatusPill,
  SummaryStrip,
} from "@/components/owner-ui";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/mobile/components/ui/Primitives";

export default function MoneyDuesTab() {
  const navigate = useNavigate();
  const { selectedPgId } = useApp();
  const now = new Date();
  const rentQuery = useRentCollectionDashboard(selectedPgId, now.getMonth() + 1, now.getFullYear());
  const unpaidRaw = rentQuery.data?.unpaidTenants ?? [];

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "overdue" | "pending" | "partial">("all");

  const rows = useMemo(() => {
    const seen = new Set<string>();
    return unpaidRaw
      .map((r: any, idx: number) => {
        const rtId = String(r.roomTenantId || r.room_tenant_id || r.tenantId || idx);
        const amount = Number(r.amountOutstanding ?? r.amountDue ?? r.pendingAmount ?? 0);
        const paid = Number(r.amountPaid ?? 0);
        const daysOverdue = Number(r.daysOverdue ?? 0);
        const status = paid > 0 ? "partial" : daysOverdue > 0 || String(r.status).toLowerCase() === "overdue" ? "overdue" : "pending";
        const dueDate = String(r.dueDate || r.nextDueDate || "Current Cycle").split("T")[0];
        return {
          key: `${rtId}::${dueDate}`,
          rtId,
          tenantId: String(r.tenantId || rtId),
          name: String(r.tenantName || r.name || "Resident"),
          room: String(r.roomNumber || r.room_number || "—"),
          bed: r.bedNumber ? `Bed ${r.bedNumber}` : "",
          amount,
          daysOverdue,
          status,
          dueDate,
        };
      })
      .filter((r) => {
        if (r.amount <= 0) return false;
        if (seen.has(r.key)) return false;
        seen.add(r.key);
        return true;
      });
  }, [unpaidRaw]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.room.toLowerCase().includes(q);
    });
  }, [rows, search, statusFilter]);

  const totals = useMemo(() => {
    let all = 0;
    let overdue = 0;
    let current = 0;
    for (const r of rows) {
      all += r.amount;
      if (r.status === "overdue") overdue += r.amount;
      else current += r.amount;
    }
    return { all, overdue, current };
  }, [rows]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const r of filtered) {
      const list = map.get(r.dueDate) ?? [];
      list.push(r);
      map.set(r.dueDate, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="p-4 space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--gray-400)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tenant or room..."
            className="w-full rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] pl-9 pr-3 py-2 text-xs text-[var(--gray-900)]"
          />
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => navigate("/rent-payments/reminders")}
          className="bg-[var(--success-text)] hover:opacity-90 text-white gap-1.5 text-xs"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp Remind
        </Button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" data-no-swipe="true">
        {(["all", "overdue", "pending", "partial"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize border ${
              statusFilter === s
                ? "bg-[var(--brand-600)] text-white border-[var(--brand-600)]"
                : "bg-[var(--table-bg)] text-[var(--gray-600)] border-[var(--table-border)]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <SummaryStrip
        items={[
          { id: "all", label: "All Dues", value: formatINR(totals.all), tone: "error" },
          { id: "current", label: "Current", value: formatINR(totals.current), tone: "brand" },
          { id: "overdue", label: "Overdue", value: formatINR(totals.overdue), tone: "warning" },
          { id: "count", label: "Tenants", value: rows.length },
        ]}
      />

      {filtered.length === 0 ? (
        <EntityEmptyState
          title="No dues — all clear"
          description="No unpaid rent dues match the current filter."
        />
      ) : (
        <div className="space-y-4">
          {grouped.map(([dueDate, list]) => {
            const groupTotal = list.reduce((s, x) => s + x.amount, 0);
            return (
              <div key={dueDate} className="space-y-2.5">
                <GroupHeaderPill label={`Due: ${dueDate}`} right={formatINR(groupTotal)} />
                {list.map((item) => (
                  <CapsuleCard
                    key={item.key}
                    onClick={() => navigate(`/tenants/${item.rtId}`)}
                    avatar={<Avatar name={item.name} size={40} />}
                    title={item.name}
                    subtitle={`Room ${item.room}${item.bed ? ` · ${item.bed}` : ""}`}
                    badge={
                      <StatusPill
                        tone={item.status === "overdue" ? "error" : "warning"}
                        label={item.daysOverdue > 0 ? `${item.daysOverdue}d late` : item.status === "partial" ? "Partial" : "Pending"}
                      />
                    }
                    meta={
                      <span className="font-bold text-[var(--error-text)] tabular-nums">
                        {formatINR(item.amount)} due
                      </span>
                    }
                    actions={
                      <div className="flex items-center gap-2 w-full">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => navigate("/rent-payments")}
                          className="flex-1 h-8 text-xs gap-1"
                        >
                          <IndianRupee className="h-3.5 w-3.5" /> Record Now
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => navigate("/rent-payments/reminders")}
                          className="flex-1 h-8 text-xs gap-1 bg-[var(--brand-600)] text-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> Remind
                        </Button>
                      </div>
                    }
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
