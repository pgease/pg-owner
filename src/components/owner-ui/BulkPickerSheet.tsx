import React, { useMemo, useState } from "react";
import { Check, Loader2, Search } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { usePropertyTenants, useRoomsList } from "@/hooks/usePropertyOwnerQueries";
import { createTenantDue } from "@/api/propertyOwner";
import type { DuePackageItem } from "@/constants/duePackages";
import { formatINR } from "@/mobile/utils/formatters";
import { tenantDisplayName, tenantRoomNo } from "@/lib/tenantDisplay";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

export interface BulkDueResult {
  status: "ok" | "failed";
  error?: string;
}

/** Return only ids that have not succeeded yet so retries never double-charge. */
export function getPendingRetryIds(
  selectedIds: string[],
  results: Record<string, BulkDueResult>,
): string[] {
  return selectedIds.filter((id) => results[id]?.status !== "ok");
}

export const BulkPickerSheet: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pkg: DuePackageItem | null;
}> = ({ open, onOpenChange, pkg }) => {
  const { selectedPgId, properties } = useApp();
  const pgName = properties.find((p) => p.id === selectedPgId)?.name || "your PG";
  const tenantsQuery = usePropertyTenants(open ? selectedPgId : null);
  const roomsQuery = useRoomsList(open ? selectedPgId : null, undefined, undefined, { requireBlockAndFloor: false });

  const [tab, setTab] = useState<"rooms" | "tenants">("tenants");
  const [search, setSearch] = useState("");
  const [selectedRtIds, setSelectedRtIds] = useState<Set<string>>(new Set());
  const [amount, setAmount] = useState<string>(() => (pkg?.defaultAmount ? String(pkg.defaultAmount) : ""));
  const [dueDate, setDueDate] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [step, setStep] = useState<"pick" | "review">("pick");
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<Record<string, BulkDueResult>>({});

  const tenants = useMemo(() => {
    const raw = Array.isArray(tenantsQuery.data) ? tenantsQuery.data : [];
    return raw.filter((t: any) => {
      const st = String(t.status || t.roomTenant?.status || "").toUpperCase();
      return st !== "MOVED_OUT";
    });
  }, [tenantsQuery.data]);

  const roomsRaw: any = roomsQuery.data;
  const rooms = useMemo(() => {
    const arr = Array.isArray(roomsRaw) ? roomsRaw : Array.isArray(roomsRaw?.rooms) ? roomsRaw.rooms : [];
    return arr.map((r: any) => {
      const roomTenants = tenants.filter(
        (t: any) => String(t.roomId || t.room?.id || "") === String(r.id) || tenantRoomNo(t) === String(r.roomNumber || ""),
      );
      return { ...r, roomTenants };
    });
  }, [roomsRaw, tenants]);

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t: any) =>
        tenantDisplayName(t).toLowerCase().includes(q) ||
        tenantRoomNo(t).toLowerCase().includes(q),
    );
  }, [tenants, search]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter((r: any) => String(r.roomNumber || r.name || "").toLowerCase().includes(q));
  }, [rooms, search]);

  const getRtId = (t: any) => String(t.roomTenant?.id || t.roomTenantId || t.id || "");

  const toggleRt = (rtId: string) => {
    if (!rtId) return;
    setSelectedRtIds((prev) => {
      const next = new Set(prev);
      if (next.has(rtId)) next.delete(rtId);
      else next.add(rtId);
      return next;
    });
  };

  const selectAllActive = () => {
    const all = tenants.map(getRtId).filter(Boolean);
    setSelectedRtIds(new Set(all));
    setStep("review");
  };

  const handleConfirm = async () => {
    if (!selectedPgId || !pkg || submitting) return;
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      toast({ title: "Enter a valid positive amount", variant: "destructive" });
      return;
    }
    const ids = getPendingRetryIds(Array.from(selectedRtIds), results);
    if (ids.length === 0) return;

    setSubmitting(true);
    let ok = 0;
    let failed = 0;
    const nextResults: Record<string, BulkDueResult> = { ...results };
    for (const rtId of ids) {
      try {
        await createTenantDue(
          rtId,
          {
            dueType: pkg.category,
            title: pkg.name,
            amount: numAmt,
            dueDate,
          },
          selectedPgId,
        );
        nextResults[rtId] = { status: "ok" };
        ok++;
      } catch (err: any) {
        nextResults[rtId] = { status: "failed", error: err?.message || "Failed" };
        failed++;
      }
      setResults({ ...nextResults });
    }
    setSubmitting(false);
    toast({
      title: `Dues added for ${ok} tenant${ok === 1 ? "" : "s"}`,
      description: failed > 0 ? `${failed} failed — retry will only process failed tenants.` : "No tenant was notified automatically.",
      variant: failed > 0 && ok === 0 ? "destructive" : "default",
    });
    if (failed === 0) {
      setResults({});
      setStep("pick");
      setSelectedRtIds(new Set());
      onOpenChange(false);
    }
  };

  const selectedArray = useMemo(() => Array.from(selectedRtIds), [selectedRtIds]);
  const failedCount = selectedArray.filter((id) => results[id]?.status === "failed").length;
  const tenantByRtId = useMemo(() => {
    const map = new Map<string, any>();
    for (const t of tenants) {
      const id = getRtId(t);
      if (id) map.set(id, t);
    }
    return map;
  }, [tenants]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="pgease-sheet sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{pkg ? `${pkg.name} · ${pgName}` : "Add Dues"}</DialogTitle>
          <DialogDescription>
            Select rooms or tenants to apply this charge. No tenant will be notified automatically.
          </DialogDescription>
        </DialogHeader>

        {step === "pick" ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--table-header-bg)] p-1">
              <button
                type="button"
                onClick={() => setTab("tenants")}
                className={`rounded-lg py-1.5 text-xs font-semibold ${tab === "tenants" ? "bg-[var(--brand-600)] text-white" : "text-[var(--gray-600)]"}`}
              >
                Tenants ({tenants.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("rooms")}
                className={`rounded-lg py-1.5 text-xs font-semibold ${tab === "rooms" ? "bg-[var(--brand-600)] text-white" : "text-[var(--gray-600)]"}`}
              >
                Rooms ({rooms.length})
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--gray-400)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by name or room..."
                className="w-full rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] pl-9 pr-3 py-2 text-xs text-[var(--gray-900)]"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={tenants.length === 0}
              onClick={selectAllActive}
              className="w-full justify-center text-xs font-semibold border-[var(--brand-600)] text-[var(--brand-600)]"
            >
              Add Dues for all {tenants.length} Tenants →
            </Button>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {tab === "tenants"
                ? filteredTenants.map((t: any) => {
                    const rtId = getRtId(t);
                    const checked = selectedRtIds.has(rtId);
                    return (
                      <button
                        key={rtId}
                        type="button"
                        onClick={() => toggleRt(rtId)}
                        className="w-full flex items-center justify-between rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] px-3 py-2 text-left text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[var(--gray-900)]">{tenantDisplayName(t)}</div>
                          <div className="text-[11px] text-[var(--gray-500)]">Room {tenantRoomNo(t)}</div>
                        </div>
                        <span
                          className={`h-5 w-5 rounded flex items-center justify-center border ${
                            checked ? "bg-[var(--brand-600)] border-[var(--brand-600)] text-white" : "border-[var(--gray-300)]"
                          }`}
                        >
                          {checked ? <Check className="h-3.5 w-3.5" /> : null}
                        </span>
                      </button>
                    );
                  })
                : filteredRooms.map((r: any) => {
                    const count = r.roomTenants.length;
                    return (
                      <div
                        key={r.id}
                        className="rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] px-3 py-2 text-xs flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-[var(--gray-900)]">Room {r.roomNumber || r.name}</div>
                          <div className="text-[11px] text-[var(--gray-500)]">
                            {count === 0 ? "Vacant room" : `${count} tenant${count === 1 ? "" : "s"} staying`}
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={count === 0}
                          onClick={() => {
                            const next = new Set(selectedRtIds);
                            r.roomTenants.forEach((t: any) => {
                              const id = getRtId(t);
                              if (id) next.add(id);
                            });
                            setSelectedRtIds(next);
                            setStep("review");
                          }}
                          className="h-7 text-[11px]"
                        >
                          Add Dues
                        </Button>
                      </div>
                    );
                  })}
            </div>

            <Button
              type="button"
              disabled={selectedRtIds.size === 0}
              onClick={() => setStep("review")}
              className="w-full bg-[var(--brand-600)] text-white"
            >
              Continue ({selectedRtIds.size} selected)
            </Button>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[var(--table-border)] bg-[var(--table-header-bg)] p-3">
              <div className="font-semibold text-[var(--gray-900)]">
                Applying to {selectedRtIds.size} tenant{selectedRtIds.size === 1 ? "" : "s"}
              </div>
              <div className="text-[11px] text-[var(--gray-500)] mt-0.5">
                No tenant will be notified automatically.
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[var(--gray-700)]">Amount per tenant (₹)</label>
              <input
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={pkg?.defaultAmount ? String(pkg.defaultAmount) : "e.g. 500"}
                className="w-full rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[var(--gray-700)]">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--table-border)] bg-[var(--table-bg)] px-3 py-2 text-sm"
              />
            </div>

            {Number(amount) > 0 && (
              <div className="text-right font-semibold text-[var(--gray-900)] tabular-nums">
                Total: {formatINR(Number(amount) * selectedRtIds.size)}
              </div>
            )}

            {Object.keys(results).length > 0 && (
              <div className="max-h-36 overflow-y-auto space-y-1 rounded-xl border border-[var(--table-border)] p-2">
                {selectedArray.map((rtId) => {
                  const res = results[rtId];
                  if (!res) return null;
                  const t = tenantByRtId.get(rtId);
                  return (
                    <div key={rtId} className="flex items-center justify-between text-[11px]">
                      <span className="truncate font-medium text-[var(--gray-800)]">
                        {t ? `${tenantDisplayName(t)} (Room ${tenantRoomNo(t)})` : rtId}
                      </span>
                      <span className={res.status === "ok" ? "font-semibold text-[var(--success-text)]" : "font-semibold text-[var(--error-text)]"}>
                        {res.status === "ok" ? "Added" : `Failed${res.error ? `: ${res.error}` : ""}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setResults({});
                  setStep("pick");
                }}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirm()}
                className="flex-1 bg-[var(--brand-600)] text-white"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                {failedCount > 0 ? `Retry Failed (${failedCount})` : "Confirm & Add Dues"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
