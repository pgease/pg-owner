import React, { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BedDouble, Info, Loader2, Plus } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { CanAccessPage } from "@/components/PermissionGuard";
import {
  createTenantCharge,
  getTenantDuesSummary,
  type PropertyTenant,
} from "@/api/propertyOwner";
import { usePropertyTenants } from "@/hooks/usePropertyOwnerQueries";
import { formatINR } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/use-toast";
import { PageHeader } from "@/components/common/PageHeader";

const DUES_ROWS: Array<{ key: string; label: string; helper?: string }> = [
  { key: "rent", label: "Rent" },
  { key: "security_deposit", label: "Security Deposit" },
  { key: "mess", label: "Mess" },
  { key: "electricity", label: "Electricity Bill" },
  { key: "late_fine", label: "Manual Late Fine" },
  { key: "wifi", label: "Wifi" },
  { key: "maintenance", label: "Maintenance Bill" },
  { key: "laundry", label: "Laundry Bill" },
  { key: "agreement", label: "Rental Agreement Charges" },
  { key: "other", label: "Other" },
];

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function AddTenantDuesPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { selectedPgId, properties } = useApp();
  const currentPg = properties.find((p) => p.id === selectedPgId);

  const { data: tenants = [] } = usePropertyTenants(selectedPgId);
  const tenant = useMemo<PropertyTenant | undefined>(() => {
    const list = Array.isArray(tenants) ? tenants : [];
    return list.find((t: any) => t.id === id || t.roomTenantId === id);
  }, [tenants, id]);

  const roomTenantId = (tenant as any)?.roomTenantId || id || "";

  const now = new Date();
  const [periodMonth] = useState(now.getMonth() + 1);
  const [periodYear] = useState(now.getFullYear());

  const duesQuery = useQuery({
    queryKey: ["tenant-dues-summary", selectedPgId, roomTenantId, periodMonth, periodYear],
    queryFn: () => getTenantDuesSummary(selectedPgId!, roomTenantId, { periodMonth, periodYear }),
    enabled: Boolean(selectedPgId && roomTenantId),
  });

  const [activeCharge, setActiveCharge] = useState<{ key: string; label: string } | null>(null);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const periodLabel = `${SHORT_MONTHS[periodMonth - 1]} ${periodYear}`;
  const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextRentLabel = `1 ${SHORT_MONTHS[nextMonthDate.getMonth()]}`;

  const handleOpenAdd = (row: { key: string; label: string }) => {
    setActiveCharge(row);
    setAmount("");
    setNotes("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPgId || !roomTenantId || !activeCharge) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      await createTenantCharge(selectedPgId, roomTenantId, {
        chargeType: activeCharge.key,
        title: activeCharge.label,
        amount: numericAmount,
        periodMonth,
        periodYear,
        notes: notes.trim() || undefined,
      });
      toast({ title: `${activeCharge.label} added`, description: `${formatINR(numericAmount)} added to dues.` });
      setActiveCharge(null);
      await Promise.all([
        duesQuery.refetch(),
        queryClient.invalidateQueries({ queryKey: ["tenant-all-dues"] }),
        queryClient.invalidateQueries({ queryKey: ["tenant-dues-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["property-tenants"] }),
        queryClient.invalidateQueries({ queryKey: ["rent-dashboard"] }),
      ]);
    } catch (err: any) {
      toast({
        title: "Could not add due",
        description: err?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const monthlyRent = duesQuery.data?.monthlyRent ?? Number((tenant as any)?.monthlyRent ?? 0);
  const securityDeposit = duesQuery.data?.securityDeposit ?? Number((tenant as any)?.securityDeposit ?? 0);
  const roomNum = (tenant as any)?.roomNumber ?? (tenant as any)?.room?.roomNumber ?? "—";
  const bedNum = (tenant as any)?.bedNumber ?? (tenant as any)?.bed?.bedNumber;

  return (
    <CanAccessPage permission="manual_rent_add">
      <div className="max-w-3xl mx-auto space-y-4 pb-12">
        <div className="hidden md:block">
          <PageHeader
            title="Add Dues"
            description={currentPg?.name || "Manage tenant dues & charges"}
            action={
              <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
                Back
              </Button>
            }
          />
        </div>

        {/* Tenant Header Card */}
        <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-4 shadow-[var(--ms-shadow-card)] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[var(--ms-ink)] truncate">
                {tenant?.name || "Resident"}
              </h2>
              <p className="text-xs text-[var(--ms-ink-3)] truncate">{currentPg?.name}</p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#008080]/10 px-2.5 py-1 text-xs font-medium text-[#008080] shrink-0">
              <BedDouble className="h-3.5 w-3.5" />
              <span>
                Room {roomNum}
                {bedNum ? ` · Bed ${bedNum}` : ""}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-[var(--ms-ink-2)] pt-1 border-t border-[var(--ms-divider)] tabular-nums">
            <span>Rent: {formatINR(monthlyRent)}</span>
            <span>Security: {formatINR(securityDeposit)}</span>
          </div>
        </div>

        {/* Info Banner */}
        <div className="flex items-center gap-2.5 rounded-xl border border-[#008080]/20 bg-[#008080]/10 px-3.5 py-2.5 text-xs font-medium text-[#008080]">
          <Info className="h-4 w-4 shrink-0" />
          <span>PG Ease will add Rent automatically on {nextRentLabel}</span>
        </div>

        {/* Dues Table */}
        <div className="overflow-hidden rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] shadow-[var(--ms-shadow-card)]">
          <div className="grid grid-cols-12 items-center border-b border-[var(--ms-divider)] bg-muted/30 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ms-ink-3)]">
            <span className="col-span-5">Dues Type</span>
            <span className="col-span-4 text-center">Current Status</span>
            <span className="col-span-3 text-right">Add Dues</span>
          </div>

          {duesQuery.isLoading ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : (
            <div className="divide-y divide-[var(--ms-divider)]">
              {DUES_ROWS.map((row) => {
                const entry = duesQuery.data?.byType?.[row.key];
                const dueAmount = Number(entry?.amount ?? 0);
                const hasDue = dueAmount > 0;
                return (
                  <div key={row.key} className="grid grid-cols-12 items-center gap-2 px-4 py-3.5">
                    <div className="col-span-5 text-[13.5px] font-medium text-[var(--ms-ink)]">
                      {row.label}
                    </div>
                    <div className="col-span-4 text-center">
                      {hasDue ? (
                        <div>
                          <div className="text-[13.5px] font-bold text-amber-600 tabular-nums">
                            {formatINR(dueAmount)}
                          </div>
                          <div className="text-[11px] text-[var(--ms-ink-3)]">Due: {periodLabel}</div>
                        </div>
                      ) : (
                        <span className="text-[12.5px] font-semibold text-emerald-600">No Dues</span>
                      )}
                    </div>
                    <div className="col-span-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleOpenAdd(row)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#008080]/40 bg-white dark:bg-transparent px-2.5 py-1.5 text-[12px] font-semibold text-[#008080] hover:bg-[#008080]/10 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Dues</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <Dialog open={Boolean(activeCharge)} onOpenChange={(open) => !open && setActiveCharge(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Add {activeCharge?.label}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="charge-amount">Amount (₹)</Label>
                <Input
                  id="charge-amount"
                  type="number"
                  min={1}
                  step="1"
                  required
                  placeholder="Enter amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="charge-notes">Notes (optional)</Label>
                <Textarea
                  id="charge-notes"
                  rows={2}
                  placeholder="e.g. Month / meter / reason"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setActiveCharge(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#008080] hover:bg-[#006B6B] text-white"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add Dues"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </CanAccessPage>
  );
}
