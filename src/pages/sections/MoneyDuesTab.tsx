import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IndianRupee, Loader2, MessageCircle, Search } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { usePostManualRentMutation, useRentCollectionDashboard } from "@/hooks/usePropertyOwnerQueries";
import { sendWhatsAppRentReminder } from "@/api/propertyOwner";
import { formatINR } from "@/mobile/utils/formatters";
import {
  CapsuleCard,
  EntityEmptyState,
  GroupHeaderPill,
  StatusPill,
  SummaryStrip,
} from "@/components/owner-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar } from "@/mobile/components/ui/Primitives";
import { toast } from "@/components/ui/use-toast";

export function getRentReminderText(params: {
  tenantName: string;
  pgName: string;
  amount: number;
  dueDate: string;
  room?: string;
}): string {
  const roomPart = params.room && params.room !== "—" ? ` (Room ${params.room})` : "";
  return `Hi ${params.tenantName}${roomPart}, this is a gentle reminder from ${params.pgName} that your rent due of ${formatINR(params.amount)} (${params.dueDate}) is pending. Please pay at your earliest convenience. Thank you!`;
}

/** Return only items not yet sent in the current bulk-remind session. */
export function getPendingReminderItems<T extends { key: string }>(
  items: T[],
  sentKeys: Set<string>,
): T[] {
  return items.filter((item) => !sentKeys.has(item.key));
}

interface DueRow {
  key: string;
  rtId: string;
  tenantId: string;
  name: string;
  room: string;
  bed: string;
  amount: number;
  daysOverdue: number;
  status: "overdue" | "pending" | "partial";
  dueDate: string;
}

export default function MoneyDuesTab() {
  const navigate = useNavigate();
  const { selectedPgId, properties } = useApp();
  const pgName = properties.find((p) => p.id === selectedPgId)?.name || "your PG";
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const rentQuery = useRentCollectionDashboard(selectedPgId, month, year);
  const manualMut = usePostManualRentMutation(selectedPgId);
  const unpaidRaw = rentQuery.data?.unpaidTenants ?? [];

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "overdue" | "pending" | "partial">("all");

  // Record Now dialog state
  const [recordTarget, setRecordTarget] = useState<DueRow | null>(null);
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMode, setPaymentMode] = useState("cash");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");

  // Per-tenant & bulk remind preview dialog state
  const [remindTarget, setRemindTarget] = useState<DueRow | null>(null);
  const [bulkRemindOpen, setBulkRemindOpen] = useState(false);
  const [bulkSentKeys, setBulkSentKeys] = useState<Set<string>>(new Set());
  const [reminding, setReminding] = useState(false);

  useEffect(() => {
    setBulkSentKeys(new Set());
  }, [selectedPgId]);

  const rows: DueRow[] = useMemo(() => {
    const seen = new Set<string>();
    return unpaidRaw
      .map((r: any, idx: number): DueRow => {
        const rtId = String(r.roomTenantId || r.room_tenant_id || r.tenantId || idx);
        const amount = Number(r.amountOutstanding ?? r.amountDue ?? r.pendingAmount ?? 0);
        const paid = Number(r.amountPaid ?? 0);
        const daysOverdue = Number(r.daysOverdue ?? 0);
        const status: DueRow["status"] =
          paid > 0 ? "partial" : daysOverdue > 0 || String(r.status).toLowerCase() === "overdue" ? "overdue" : "pending";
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
    const map = new Map<string, DueRow[]>();
    for (const r of filtered) {
      const list = map.get(r.dueDate) ?? [];
      list.push(r);
      map.set(r.dueDate, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const pendingBulkRemind = useMemo(
    () => getPendingReminderItems(filtered, bulkSentKeys),
    [filtered, bulkSentKeys],
  );

  const openRecordDialog = (item: DueRow) => {
    setRecordTarget(item);
    setAmountPaid(String(item.amount));
    setPaymentMode("cash");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setPaymentReference("");
    setPaymentNote("");
  };

  const handleSaveManualPayment = async () => {
    if (!selectedPgId || !recordTarget) return;
    const amt = parseFloat(amountPaid);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast({ title: "Enter a valid positive amount", variant: "destructive" });
      return;
    }
    const parsedDate = paymentDate ? Date.parse(`${paymentDate}T12:00:00`) : NaN;
    if (!paymentDate || !Number.isFinite(parsedDate)) {
      toast({ title: "Select a valid payment date", variant: "destructive" });
      return;
    }
    try {
      await manualMut.mutateAsync({
        roomTenantId: recordTarget.rtId,
        tenantId: recordTarget.tenantId,
        periodMonth: month,
        periodYear: year,
        amountPaid: amt,
        paymentMethod: paymentMode,
        reference: paymentReference.trim() || undefined,
        paidAt: new Date(parsedDate).toISOString(),
        notes: paymentNote.trim() || undefined,
      });
      toast({
        title: "Payment recorded",
        description: `${formatINR(amt)} recorded for ${recordTarget.name}.`,
      });
      setRecordTarget(null);
      void rentQuery.refetch();
    } catch (e: any) {
      toast({
        title: "Could not record payment",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleConfirmSingleRemind = async () => {
    if (!selectedPgId || !remindTarget || reminding) return;
    setReminding(true);
    try {
      await sendWhatsAppRentReminder(selectedPgId, remindTarget.rtId, {
        customAmount: remindTarget.amount,
        dueDate: remindTarget.dueDate,
      });
      toast({
        title: "WhatsApp reminder sent",
        description: `Notified ${remindTarget.name} for ${formatINR(remindTarget.amount)}.`,
      });
      setRemindTarget(null);
    } catch (e: any) {
      toast({
        title: "Failed to send reminder",
        description: e?.message || "Try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setReminding(false);
    }
  };

  const handleConfirmBulkRemind = async () => {
    const pending = getPendingReminderItems(filtered, bulkSentKeys);
    if (!selectedPgId || pending.length === 0 || reminding) return;
    setReminding(true);
    let sent = 0;
    let failed = 0;
    const nextSent = new Set(bulkSentKeys);
    for (const item of pending) {
      try {
        await sendWhatsAppRentReminder(selectedPgId, item.rtId, {
          customAmount: item.amount,
          dueDate: item.dueDate,
        });
        nextSent.add(item.key);
        setBulkSentKeys(new Set(nextSent));
        sent++;
      } catch {
        failed++;
      }
    }
    setReminding(false);
    toast({
      title: `Reminders sent: ${sent}`,
      description: failed > 0 ? `${failed} failed — retry will skip already-sent tenants.` : "All listed tenants notified on WhatsApp.",
      variant: failed > 0 && sent === 0 ? "destructive" : "default",
    });
    if (failed === 0) {
      setBulkSentKeys(new Set());
      setBulkRemindOpen(false);
    }
  };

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
          disabled={pendingBulkRemind.length === 0}
          onClick={() => setBulkRemindOpen(true)}
          className="bg-[var(--success-text)] hover:opacity-90 text-white gap-1.5 text-xs"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp Remind ({pendingBulkRemind.length})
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
                          onClick={(e) => {
                            e.stopPropagation();
                            openRecordDialog(item);
                          }}
                          className="flex-1 h-8 text-xs gap-1"
                        >
                          <IndianRupee className="h-3.5 w-3.5" /> Record Now
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRemindTarget(item);
                          }}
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

      {/* Manual Rent Collection Dialog */}
      <Dialog open={Boolean(recordTarget)} onOpenChange={(o) => !o && setRecordTarget(null)}>
        <DialogContent className="pgease-sheet sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <IndianRupee className="h-4 w-4 text-[var(--brand-600)]" />
              Record Rent Payment
            </DialogTitle>
            <DialogDescription>
              {recordTarget ? `${recordTarget.name} · Room ${recordTarget.room}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Amount Paid (₹)</Label>
                <Input type="number" min="1" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Method</Label>
                <Select value={paymentMode} onValueChange={setPaymentMode}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="gpay">GPay</SelectItem>
                    <SelectItem value="phonepe">PhonePe</SelectItem>
                    <SelectItem value="paytm">Paytm</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="bank_transfer">Bank</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="cheque">Cheque</SelectItem>
                    <SelectItem value="other">Others</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Payment Date</Label>
                <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">UTR / Reference</Label>
                <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="Optional" className="h-9 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Note</Label>
              <Input value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} placeholder="Received at office" className="h-9 text-xs" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setRecordTarget(null)}>Cancel</Button>
            <Button type="button" size="sm" disabled={manualMut.isPending} onClick={() => void handleSaveManualPayment()} className="bg-[var(--brand-600)] text-white">
              {manualMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              Save Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Per-tenant Remind Preview & Confirm Dialog */}
      <Dialog open={Boolean(remindTarget)} onOpenChange={(o) => !o && setRemindTarget(null)}>
        <DialogContent className="pgease-sheet sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send WhatsApp Reminder</DialogTitle>
            <DialogDescription>
              {remindTarget ? `Recipient: ${remindTarget.name} · Room ${remindTarget.room} · ${formatINR(remindTarget.amount)}` : ""}
            </DialogDescription>
          </DialogHeader>
          {remindTarget ? (
            <div className="rounded-xl border border-[var(--table-border)] bg-[var(--table-header-bg)] p-3 text-xs leading-relaxed text-[var(--gray-700)]">
              {getRentReminderText({
                tenantName: remindTarget.name,
                pgName,
                amount: remindTarget.amount,
                dueDate: remindTarget.dueDate,
                room: remindTarget.room,
              })}
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setRemindTarget(null)}>Cancel</Button>
            <Button type="button" size="sm" disabled={reminding} onClick={() => void handleConfirmSingleRemind()} className="bg-[var(--brand-600)] text-white">
              {reminding ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              Confirm &amp; Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Remind Preview & Confirm Dialog */}
      <Dialog open={bulkRemindOpen} onOpenChange={setBulkRemindOpen}>
        <DialogContent className="pgease-sheet sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Send WhatsApp Reminders ({pendingBulkRemind.length})</DialogTitle>
            <DialogDescription>
              Review pending recipients and sample message before sending.
            </DialogDescription>
          </DialogHeader>
          {pendingBulkRemind[0] ? (
            <div className="rounded-xl border border-[var(--table-border)] bg-[var(--table-header-bg)] p-3 text-xs leading-relaxed text-[var(--gray-700)]">
              {getRentReminderText({
                tenantName: pendingBulkRemind[0].name,
                pgName,
                amount: pendingBulkRemind[0].amount,
                dueDate: pendingBulkRemind[0].dueDate,
                room: pendingBulkRemind[0].room,
              })}
            </div>
          ) : null}
          <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs">
            {pendingBulkRemind.map((item) => (
              <div key={item.key} className="flex items-center justify-between rounded-lg border border-[var(--table-border)] px-2.5 py-1.5">
                <span className="font-medium text-[var(--gray-900)]">{item.name} · Room {item.room}</span>
                <span className="font-semibold text-[var(--error-text)] tabular-nums">{formatINR(item.amount)}</span>
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setBulkRemindOpen(false)}>Cancel</Button>
            <Button type="button" size="sm" disabled={reminding || pendingBulkRemind.length === 0} onClick={() => void handleConfirmBulkRemind()} className="bg-[var(--success-text)] text-white">
              {reminding ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              Send to {pendingBulkRemind.length} Tenant{pendingBulkRemind.length === 1 ? "" : "s"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
