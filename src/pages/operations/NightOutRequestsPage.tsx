import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CheckCircle2, Clock, MapPin, Moon, Plus, User, Phone, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/context/AppContext";
import { createNightOutRequest, getNightOutRequests, updateNightOutRequestStatus, informParentNightOut } from "@/api/propertyOwner";
import { usePropertyTenants } from "@/hooks/usePropertyOwnerQueries";
import { CanAccessPage } from "@/components/PermissionGuard";
import { toast } from "@/components/ui/use-toast";
import { formatIST } from "@/lib/formatters";
import { formatDate } from "@/mobile/utils/formatters";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { FilterBar } from "@/components/common/FilterBar";
import { StatCard } from "@/components/common/StatCard";

export type MovementFilter = "all" | "pending" | "approved" | "rejected" | "currently_out" | "returned" | "upcoming";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const DATE_OPTIONS = Array.from({ length: 21 }, (_, index) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + index);
  const when = formatDate(date);
  const label = index === 0 ? `Today · ${when}` : index === 1 ? `Tomorrow · ${when}` : when;
  return { value: dateKey(date), label };
});

const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hours = Math.floor(index / 2);
  const minutes = index % 2 === 0 ? "00" : "30";
  const value = `${pad(hours)}:${minutes}`;
  const label = new Date(2026, 0, 1, hours, Number(minutes)).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
  return { value, label };
});

function combineWhen(day: string, time: string): Date | null {
  if (!day || !time) return null;
  const date = new Date(`${day}T${time}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function asList(value: unknown): any[] {
  let list: any[] = [];
  if (Array.isArray(value)) {
    list = value;
  } else {
    const record = value as { data?: unknown; requests?: unknown; tenants?: unknown } | null;
    if (Array.isArray(record?.data)) list = record.data;
    else if (Array.isArray(record?.requests)) list = record.requests;
    else if (Array.isArray(record?.tenants)) list = record.tenants;
  }
  return list.map((item) => {
    if (item && item.request && typeof item.request === "object") {
      return {
        ...item.request,
        id: item.request.id || item.id,
        tenant: item.tenant || item.request.tenant,
        room: item.room || item.request.room,
        tenantName: item.tenant?.name || item.request.tenantName || item.request.tenant?.name,
        tenantPhone: item.tenant?.phone || item.request.tenantPhone || item.request.tenant?.phone,
        roomNumber: item.room?.roomNumber || item.request.roomNumber || item.request.room?.roomNumber,
        floorName: item.floorName || item.request.floorName,
        blockName: item.blockName || item.request.blockName,
      };
    }
    return item;
  });
}

function getMovementState(req: any): "away" | "upcoming" | "returned" {
  const now = Date.now();
  const leave = req.leaveDate || req.fromDate;
  const ret = req.returnDate || req.toDate;
  const leaveTs = leave ? new Date(leave).getTime() : 0;
  const retTs = ret ? new Date(ret).getTime() : 0;

  if (retTs && now > retTs) {
    return "returned";
  }
  if (leaveTs && now < leaveTs) {
    return "upcoming";
  }
  return "away"; // resident is currently away tonight
}

function formatWhen(value?: string): string {
  return formatIST(value);
}

function tenantName(req: any): string {
  if (!req) return "This tenant";
  return req.tenantName || req.tenant?.name || req.tenant?.fullName || "Tenant";
}

function roomLabel(req: any): string {
  const room = req.roomNumber || req.room?.roomNumber;
  return room ? `Room ${room}` : "Room not set";
}

export default function NightOutRequestsPage() {
  const { selectedPgId, properties } = useApp();
  const queryClient = useQueryClient();
  const selectedPg = properties.find((p) => p.id === selectedPgId);

  const [movementFilter, setMovementFilter] = useState<MovementFilter>("all");
  const [search, setSearch] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const [leaveDay, setLeaveDay] = useState("");
  const [leaveTime, setLeaveTime] = useState("");
  const [returnDay, setReturnDay] = useState("");
  const [returnTime, setReturnTime] = useState("");
  const [reason, setReason] = useState("");
  const [destinationAddress, setDestinationAddress] = useState("");
  const [contactDuringStay, setContactDuringStay] = useState("");
  const [parentConsentConfirmed, setParentConsentConfirmed] = useState(false);

  const { data: tenantsData = [] } = usePropertyTenants(selectedPgId);
  const tenantsList = asList(tenantsData);

  const requestsQuery = useQuery({
    queryKey: ["nightOutRequests", selectedPgId],
    queryFn: () => (selectedPgId ? getNightOutRequests(selectedPgId) : null),
    enabled: Boolean(selectedPgId),
  });

  // OW-13: Approve / Reject Night-out
  const updateNightOutStatusMut = useMutation({
    mutationFn: ({ id, status, remarks }: { id: string; status: "approved" | "rejected"; remarks?: string }) => {
      if (!selectedPgId) throw new Error("Select a PG property");
      return updateNightOutRequestStatus(selectedPgId, id, { status, remarks });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["nightOutRequests", selectedPgId] });
      toast({
        title: `Night-out ${variables.status === "approved" ? "Approved" : "Rejected"}`,
        description: "Status updated and resident notified.",
      });
    },
    onError: (err: any) => {
      toast({
        title: "Failed to update night-out",
        description: err?.message || "Could not update status.",
        variant: "destructive",
      });
    },
  });

  // OW-13: Inform Parent / Guardian
  const informParentMut = useMutation({
    mutationFn: (id: string) => {
      if (!selectedPgId) throw new Error("Select a PG property");
      return informParentNightOut(selectedPgId, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["nightOutRequests", selectedPgId] });
      toast({
        title: "Parent / Guardian Informed 📱",
        description: "WhatsApp intimation dispatched to registered emergency contact.",
      });
    },
    onError: (err: any) => {
      console.error("[NightOut] informParent failed:", err);
      toast({
        title: "Could not send automatic alert",
        description: "Please share the night-out update directly with the guardian via WhatsApp or call.",
        variant: "destructive",
      });
    },
  });

  const createNightOutMutation = useMutation({
    mutationFn: async () => {
      const leaveAt = combineWhen(leaveDay, leaveTime);
      const returnAt = combineWhen(returnDay, returnTime);
      if (!selectedPgId || !selectedTenantId || !leaveAt || !returnAt) return;
      const stayPhone = contactDuringStay.replace(/\D/g, "");
      if (stayPhone && stayPhone.length !== 10) {
        throw new Error("Stay contact must be a 10-digit mobile number.");
      }
      return createNightOutRequest(selectedPgId, {
        tenantId: selectedTenantId,
        leaveDate: leaveAt.toISOString(),
        returnDate: returnAt.toISOString(),
        reason: reason.trim() || undefined,
        destinationAddress: destinationAddress.trim() || undefined,
        contactDuringStay: contactDuringStay.trim() || undefined,
        parentConsentConfirmed: parentConsentConfirmed,
      });
    },
    onSuccess: () => {
      toast({ title: "Night out entry recorded", description: "Saved and logged in movement register." });
      setAddOpen(false);
      setSelectedTenantId("");
      setLeaveDay("");
      setLeaveTime("");
      setReturnDay("");
      setReturnTime("");
      setReason("");
      setDestinationAddress("");
      setContactDuringStay("");
      setParentConsentConfirmed(false);
      queryClient.invalidateQueries({ queryKey: ["nightOutRequests", selectedPgId] });
    },
    onError: (error: unknown) => {
      toast({
        title: "Couldn't record entry",
        description: error instanceof Error ? error.message : "Check the details and try again.",
        variant: "destructive",
      });
    },
  });

  const requests = asList(requestsQuery.data);

  const counts = useMemo(() => {
    return requests.reduce(
      (acc, req) => {
        const state = getMovementState(req);
        if (state === "away") acc.currentlyOut += 1;
        else if (state === "returned") acc.returned += 1;
        else if (state === "upcoming") acc.upcoming += 1;
        const st = String(req.status || "pending").toLowerCase();
        if (st === "pending" || st === "requested") acc.pending += 1;
        else if (st === "approved") acc.approved += 1;
        else if (st === "rejected" || st === "declined") acc.rejected += 1;
        return acc;
      },
      { currentlyOut: 0, returned: 0, upcoming: 0, pending: 0, approved: 0, rejected: 0 }
    );
  }, [requests]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((req) => {
      const state = getMovementState(req);
      const st = String(req.status || "pending").toLowerCase();
      if (movementFilter === "pending" && st !== "pending" && st !== "requested") return false;
      if (movementFilter === "approved" && st !== "approved") return false;
      if (movementFilter === "rejected" && st !== "rejected" && st !== "declined") return false;
      if (movementFilter === "currently_out" && state !== "away") return false;
      if (movementFilter === "returned" && state !== "returned") return false;
      if (movementFilter === "upcoming" && state !== "upcoming") return false;
      if (!q) return true;
      return [tenantName(req), roomLabel(req), req.reason, req.destinationAddress].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
  }, [requests, search, movementFilter]);

  const leaveAt = combineWhen(leaveDay, leaveTime);
  const returnAt = combineWhen(returnDay, returnTime);
  const returnIsAfterLeave = Boolean(leaveAt && returnAt && returnAt > leaveAt);
  const canIssue = Boolean(selectedTenantId && returnIsAfterLeave);

  return (
    <CanAccessPage permission="nightout_view">
      <div className="space-y-4 md:space-y-6 pb-24 animate-fade-in">
        <PageHeader
          title="Night Out Register"
          description={selectedPg ? `Resident night out intimation log for ${selectedPg.name}.` : "Resident night out intimation log."}
          actions={
            <Button className="hidden md:inline-flex gap-1.5 bg-[#008080] hover:bg-[#006B6B] text-white font-semibold" onClick={() => setAddOpen(true)} disabled={!selectedPgId}>
              <Plus className="h-4 w-4" /> Record Night Out
            </Button>
          }
        />

        {!selectedPgId ? (
          <EmptyState icon={<Building2 className="h-6 w-6" />} title="Select a property" description="Choose a PG to view night out logs." />
        ) : (
          <>
            {/* Compact Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
              <div className="rounded-2xl border border-border bg-card p-3 flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
                  <Moon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground truncate">Total</p>
                  <p className="text-lg font-bold leading-tight tabular-nums">{requestsQuery.isLoading ? "—" : requests.length}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-3 flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                  <LogOut className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground truncate">Currently Out</p>
                  <p className="text-lg font-bold leading-tight tabular-nums">{requestsQuery.isLoading ? "—" : counts.currentlyOut}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-3 flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground truncate">Upcoming</p>
                  <p className="text-lg font-bold leading-tight tabular-nums">{requestsQuery.isLoading ? "—" : counts.upcoming}</p>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-3 flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground truncate">Returned</p>
                  <p className="text-lg font-bold leading-tight tabular-nums">{requestsQuery.isLoading ? "—" : counts.returned}</p>
                </div>
              </div>
            </div>

            {/* Search + single Filter dropdown */}
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tenant, room, or reason"
                aria-label="Search night out movement logs"
                className="h-9 flex-1 min-w-[180px]"
              />
              <select
                aria-label="Filter night out status"
                value={movementFilter}
                onChange={(e) => setMovementFilter(e.target.value as any)}
                className="h-9 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground cursor-pointer focus:border-[#008080] focus:outline-none"
              >
                <option value="all">Filter: All ({requests.length})</option>
                <option value="currently_out">Currently Out ({counts.currentlyOut})</option>
                <option value="upcoming">Upcoming ({counts.upcoming})</option>
                <option value="returned">Returned ({counts.returned})</option>
              </select>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {requestsQuery.isLoading ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : requestsQuery.isError ? (
                <ErrorState
                  title="Couldn't load night out logs"
                  description="Records didn't load. Try again."
                  onRetry={() => void requestsQuery.refetch()}
                  retrying={requestsQuery.isFetching}
                />
              ) : visible.length === 0 ? (
                <EmptyState
                  icon={<Moon className="h-6 w-6" />}
                  title={requests.length === 0 ? "No night out movements recorded" : "No intimations match these filters"}
                  description={requests.length === 0 ? "Night out entries from residents will appear here automatically when submitted from the app." : "Clear the search or status filter to see every record."}
                  action={
                    requests.length === 0 ? (
                      <Button className="gap-1.5 bg-teal-600 hover:bg-teal-700 text-white" onClick={() => setAddOpen(true)}>
                        <Plus className="h-4 w-4" /> Record Night Out
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <ul className="divide-y divide-border">
                  {visible.map((req: any, idx: number) => {
                    const movementState = getMovementState(req);
                    const leave = req.leaveDate || req.fromDate;
                    const leaveDate = leave ? new Date(leave) : null;
                    const dayNum = leaveDate && !Number.isNaN(leaveDate.getTime()) ? leaveDate.getDate() : "—";
                    const month = leaveDate && !Number.isNaN(leaveDate.getTime()) ? leaveDate.toLocaleDateString("en-IN", { month: "short" }) : "";
                    const tenantPhone = req.tenant?.phone || req.phone;

                    return (
                      <li key={req.id || req._id || idx} className="p-4 sm:p-5 hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                          {/* Left section with Date avatar & main info */}
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            {/* Date badge */}
                            <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xs">
                              <span className="text-xl font-bold leading-none tabular-nums">{dayNum}</span>
                              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{month}</span>
                            </div>

                            {/* Main Details */}
                            <div className="min-w-0 flex-1 space-y-2">
                              {/* Header: Name, Phone, Room */}
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                  <User className="h-4 w-4 text-teal-600" />
                                  {tenantName(req)}
                                </p>
                                {tenantPhone && (
                                  <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                                    <Phone className="h-3 w-3 text-slate-400" />
                                    {tenantPhone}
                                  </span>
                                )}
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
                                  {roomLabel(req)}
                                </span>
                              </div>

                              {/* Timings & Destination */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                                <div className="flex items-center gap-1.5 font-medium bg-slate-50 dark:bg-slate-900/80 px-2.5 py-1.5 rounded-md border border-slate-200/60 dark:border-slate-800">
                                  <Clock className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                                  <span>{formatWhen(leave)} → {formatWhen(req.returnDate || req.toDate)}</span>
                                </div>
                                {(req.destinationAddress || req.destination) && (
                                  <div className="flex items-center gap-1.5 bg-amber-50/60 dark:bg-amber-950/30 px-2.5 py-1.5 rounded-md border border-amber-200/60 dark:border-amber-900/40 text-amber-900 dark:text-amber-200">
                                    <MapPin className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                    <span className="truncate">Destination: <strong>{req.destinationAddress || req.destination}</strong></span>
                                  </div>
                                )}
                              </div>

                              {/* Reason Box */}
                              <div className="rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 text-xs text-slate-800 dark:text-slate-200">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">Reason: </span>
                                {req.reason || req.purpose || "No specific reason provided"}
                              </div>

                              {/* Contact & Parent Informed Status Row */}
                              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                                {req.contactDuringStay && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200 border border-blue-200 dark:border-blue-900/60 font-medium">
                                    <span>📞 Stay Contact:</span> <strong>{req.contactDuringStay}</strong>
                                  </span>
                                )}
                                <div className="flex items-center gap-2">
                                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold ${
                                    req.parentConsentConfirmed
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900"
                                      : "bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                                  }`}>
                                    {req.parentConsentConfirmed ? "✓ Parent / Guardian Informed" : "Parent Not Informed"}
                                  </span>
                                  {!req.parentConsentConfirmed && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-6 text-[10px] px-2 text-indigo-700 border-indigo-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                      onClick={() => {
                                        const gPhone =
                                          (req as any).guardianPhone ||
                                          (req as any).parentPhone ||
                                          (req as any).emergencyContact ||
                                          (req as any).tenant?.guardianPhone;
                                        if (!gPhone) {
                                          toast({
                                            title: "No guardian phone saved",
                                            description: "No parent or guardian number is saved for this tenant. Add one in the tenant profile.",
                                            variant: "destructive",
                                          });
                                          return;
                                        }
                                        informParentMut.mutate(req.id);
                                      }}
                                      disabled={informParentMut.isPending}
                                    >
                                      Notify Parent
                                    </Button>
                                  )}
                                </div>
                              </div>

                              {/* Notes if present */}
                              {req.ownerRemarks && (
                                <div className="rounded-md bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 p-2 text-xs text-teal-900 dark:text-teal-200">
                                  <span className="font-bold">Note: </span>
                                  {req.ownerRemarks}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Right side: Movement Status Badge (intimation only — no approve/reject) */}
                          <div className="shrink-0 flex flex-col items-end gap-2 pt-1">
                            <div>
                              {movementState === "away" && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs">
                                  <Moon className="h-3.5 w-3.5 text-amber-600" />
                                  Currently Away
                                </span>
                              )}
                              {movementState === "upcoming" && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-300 shadow-2xs">
                                  <Clock className="h-3.5 w-3.5 text-blue-600" />
                                  Upcoming Departure
                                </span>
                              )}
                              {movementState === "returned" && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  Returned / Completed
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}

        {/* Modal: Record Night Out on Behalf of Tenant */}
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Moon className="h-5 w-5 text-teal-600" />
                Record Night Out Intimation
              </DialogTitle>
              <DialogDescription>
                Log a resident's night out entry on their behalf.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="nightout-tenant">Resident Tenant</Label>
                <Select value={selectedTenantId} onValueChange={setSelectedTenantId}>
                  <SelectTrigger id="nightout-tenant">
                    <SelectValue placeholder="Select a resident" />
                  </SelectTrigger>
                  <SelectContent>
                    {tenantsList.map((tenant: any) => (
                      <SelectItem key={tenant.id} value={tenant.id}>
                        {tenant.name || tenant.fullName || "Tenant"}
                        {tenant.roomNumber || tenant.room?.roomNumber ? ` · Room ${tenant.roomNumber || tenant.room?.roomNumber}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label id="nightout-leave-label">Departure Date & Time</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Select value={leaveDay || undefined} onValueChange={setLeaveDay}>
                    <SelectTrigger id="nightout-leave-date" aria-labelledby="nightout-leave-label">
                      <SelectValue placeholder="Select date" />
                    </SelectTrigger>
                    <SelectContent>
                      {DATE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={leaveTime || undefined} onValueChange={setLeaveTime}>
                    <SelectTrigger id="nightout-leave-time" aria-label="Leave time">
                      <SelectValue placeholder="Select time" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.map((option) => (
                        <SelectItem key={`leave-${option.value}`} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label id="nightout-return-label">Expected Return Date & Time</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Select value={returnDay || undefined} onValueChange={setReturnDay}>
                    <SelectTrigger id="nightout-return-date" aria-labelledby="nightout-return-label">
                      <SelectValue placeholder="Select date" />
                    </SelectTrigger>
                    <SelectContent>
                      {DATE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={returnTime || undefined} onValueChange={setReturnTime}>
                    <SelectTrigger id="nightout-return-time" aria-label="Return time">
                      <SelectValue placeholder="Select time" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.map((option) => (
                        <SelectItem key={`return-${option.value}`} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nightout-destination">Destination / Hometown Address</Label>
                <Input
                  id="nightout-destination"
                  maxLength={254}
                  showCount={true}
                  value={destinationAddress}
                  onChange={(e) => setDestinationAddress(e.target.value)}
                  placeholder="e.g. Sector 62 Noida, Parents Home Jaipur"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nightout-contact">Stay Contact Number</Label>
                <Input
                  id="nightout-contact"
                  type="tel"
                  maxLength={10}
                  value={contactDuringStay}
                  onChange={(e) => setContactDuringStay(e.target.value)}
                  placeholder="10-digit mobile number"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nightout-reason">Reason for Leaving</Label>
                <Input
                  id="nightout-reason"
                  maxLength={254}
                  showCount={true}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Weekend hometown visit, Family function"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="nightout-parent-consent"
                  checked={parentConsentConfirmed}
                  onChange={(e) => setParentConsentConfirmed(e.target.checked)}
                  className="rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                />
                <Label htmlFor="nightout-parent-consent" className="text-xs font-normal cursor-pointer">
                  Parent or guardian has been informed of departure
                </Label>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button
                className="bg-teal-600 hover:bg-teal-700 text-white font-bold"
                onClick={() => createNightOutMutation.mutate()}
                disabled={!canIssue || createNightOutMutation.isPending}
              >
                {createNightOutMutation.isPending ? "Saving…" : "Save Night Out Entry"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {/* Mobile floating Record Night Out button */}
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          disabled={!selectedPgId}
          style={{ bottom: "calc(var(--ms-bottomnav-h) + var(--ms-safe-bottom) + 14px)" }}
          className="md:hidden fixed right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#008080] hover:bg-[#006B6B] disabled:opacity-50 text-white px-4 h-12 text-sm font-semibold shadow-lg active:scale-[0.97] transition-transform cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Record Night Out</span>
        </button>
      </div>
    </CanAccessPage>
  );
}
