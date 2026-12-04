import React, { useMemo, useState } from "react";
import { AlertCircle, Check, CheckCircle2, Send } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useRentCollectionDashboard } from "@/hooks/usePropertyOwnerQueries";
import { sendWhatsAppRentReminder } from "@/api/propertyOwner";
import { formatINR } from "@/mobile/utils/formatters";
import {
  ConfirmDialog,
  FilterChips,
  MobileCard,
  PrimaryButton,
  StatusChip,
} from "@/mobile/components/ui/Primitives";
import { MascotEmptyState } from "@/mobile/components/ui/MascotStates";
import { toast } from "@/components/ui/use-toast";

export default function SendRemindersPage() {
  const { selectedPgId, properties } = useApp();
  const list = Array.isArray(properties) ? properties : [];
  const selectedPg = list.find((p) => p.id === selectedPgId);

  const now = new Date();
  const rentQuery = useRentCollectionDashboard(selectedPgId, now.getMonth() + 1, now.getFullYear());
  const unpaidRaw = rentQuery.data?.unpaidTenants ?? [];

  const [filter, setFilter] = useState<"all" | "overdue" | "pending" | "partial">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<{ sent: number; failed: number; lastError?: string } | null>(null);
  const [perTenantStatus, setPerTenantStatus] = useState<Record<string, { status: "sent" | "failed"; reason?: string }>>({});
  const [templateError, setTemplateError] = useState<string | null>(null);

  const duesList = useMemo(() => {
    return unpaidRaw
      .map((r: any, idx: number) => {
        const id = String(r.roomTenantId || r.room_tenant_id || r.tenantId || idx);
        const amount = Number(r.amountOutstanding ?? r.amountDue ?? r.pendingAmount ?? 0);
        const paid = Number(r.amountPaid ?? 0);
        const status = paid > 0 ? "partial" : Number(r.daysOverdue ?? 0) > 0 || String(r.status).toLowerCase() === "overdue" ? "overdue" : "pending";
        return {
          id,
          roomTenantId: String(r.roomTenantId || r.room_tenant_id || ""),
          name: String(r.tenantName || r.name || "Resident"),
          room: String(r.roomNumber || r.room_number || "—"),
          amount,
          daysOverdue: Number(r.daysOverdue ?? 0),
          status,
        };
      })
      .filter((d) => d.amount > 0);
  }, [unpaidRaw]);

  const filtered = useMemo(() => {
    if (filter === "all") return duesList;
    return duesList.filter((d) => d.status === filter);
  }, [duesList, filter]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === filtered.length) setSelectedIds([]);
    else setSelectedIds(filtered.map((d) => d.id));
  };

  const handleSend = async () => {
    if (!selectedIds.length || !selectedPgId) return;
    setSending(true);
    let sent = 0;
    let failed = 0;
    let lastError: string | undefined;
    for (const id of selectedIds) {
      const item = duesList.find((d) => d.id === id);
      if (!item?.roomTenantId) {
        failed++;
        lastError = "Missing tenant stay reference";
        setPerTenantStatus((prev) => ({ ...prev, [id]: { status: "failed", reason: lastError } }));
        continue;
      }
      try {
        await sendWhatsAppRentReminder(selectedPgId, item.roomTenantId);
        sent++;
        setPerTenantStatus((prev) => ({ ...prev, [id]: { status: "sent" } }));
      } catch (err: any) {
        failed++;
        lastError = err?.response?.data?.message || err?.message || "Failed to send WhatsApp reminder";
        if (/template|inactive|not active|not configured|msg91|approved/i.test(String(lastError))) {
          setTemplateError(String(lastError));
        }
        setPerTenantStatus((prev) => ({ ...prev, [id]: { status: "failed", reason: lastError } }));
      }
    }
    setSending(false);
    setResults({ sent, failed, lastError });
    toast({
      title: `Reminders sent: ${sent}`,
      description: failed > 0 ? `${failed} failed${lastError ? ` (${lastError})` : " — you can retry."}` : "All selected residents notified on WhatsApp.",
      variant: failed > 0 && sent === 0 ? "destructive" : "default",
    });
  };

  const sample = duesList.find((d) => selectedIds.includes(d.id)) ?? duesList[0];

  return (
    <div className="ms-shell px-4 pt-3 pb-28 space-y-4">
      <FilterChips
        items={[
          { id: "all", label: "All", count: duesList.length },
          { id: "overdue", label: "Overdue", count: duesList.filter((d) => d.status === "overdue").length },
          { id: "pending", label: "Pending", count: duesList.filter((d) => d.status === "pending").length },
          { id: "partial", label: "Partial", count: duesList.filter((d) => d.status === "partial").length },
        ]}
        value={filter}
        onChange={(v) => setFilter(v as typeof filter)}
      />

      {/* WhatsApp Preview & Sticky Send Bar */}
      <MobileCard className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--ms-ink)]">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-[#25D366]">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969s-4.453-10-9.969-10zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.016-1.297-4.984-4.344-5.141-4.547-.141-.203-1.219-1.625-1.219-3.094 0-1.469.766-2.188 1.047-2.484.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.328.016.531-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.141-.313.297-.141.594.172.297.781 1.281 1.672 2.078 1.156 1.031 2.125 1.359 2.422 1.5.297.141.469.125.641-.078.172-.203.734-.859.938-1.156.203-.297.406-.25.672-.141.281.094 1.75.828 2.047.984.297.156.5.219.578.344.078.125.078.734-.172 1.438z" />
              </svg>
            </span>
            <span>WhatsApp Reminder</span>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            WhatsApp Only
          </span>
        </div>
        {sample && (
          <div className="rounded-xl bg-[var(--ms-page)] p-3 text-[12px] text-[var(--ms-ink-2)] leading-relaxed">
            <div className="font-semibold text-[var(--ms-ink)] mb-0.5">Message Preview</div>
            Hi {sample.name}, your rent of {formatINR(sample.amount)} for {selectedPg?.name || "your PG"} (Room {sample.room}) is pending. Please pay at your earliest convenience.
          </div>
        )}
      </MobileCard>

      {templateError && (
        <MobileCard className="p-4 border-l-4 border-l-amber-500 bg-amber-50/70">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-[14px] font-semibold text-amber-950">
                WhatsApp rent reminder template is not active yet
              </div>
              <p className="text-[12px] text-amber-800 leading-relaxed">
                {templateError}
              </p>
            </div>
          </div>
        </MobileCard>
      )}

      {results && (
        <MobileCard className="p-3.5 flex items-center gap-3 border-l-4 border-l-[var(--ms-success-icon)]">
          <CheckCircle2 className="h-5 w-5 text-[var(--ms-success)] shrink-0" />
          <div className="text-[13px]">
            Sent <strong>{results.sent}</strong> reminder(s){results.failed > 0 ? `, ${results.failed} failed` : ""}.
          </div>
        </MobileCard>
      )}

      {filtered.length === 0 ? (
        <MobileCard>
          <MascotEmptyState
            variant="empty"
            size="md"
            title="No pending dues"
            message="All residents are up to date on rent."
          />
        </MobileCard>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[12px] font-medium text-[var(--ms-ink-3)]">
              {selectedIds.length} of {filtered.length} selected
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="text-[12px] font-semibold text-[var(--ms-brand-text)] cursor-pointer"
            >
              {selectedIds.length === filtered.length ? "Deselect all" : "Select all"}
            </button>
          </div>

          {filtered.map((item) => {
            const checked = selectedIds.includes(item.id);
            const sendResult = perTenantStatus[item.id];
            return (
              <MobileCard
                key={item.id}
                onClick={() => toggle(item.id)}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={
                      checked
                        ? "h-6 w-6 rounded-lg bg-[var(--ms-brand-600)] text-white flex items-center justify-center shrink-0"
                        : "h-6 w-6 rounded-lg border-2 border-[var(--ms-border)] shrink-0"
                    }
                  >
                    {checked && <Check className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-[var(--ms-ink)] truncate">{item.name}</div>
                    <div className="text-[12px] text-[var(--ms-ink-3)]">Room {item.room}</div>
                    {sendResult && (
                      <div className="mt-1">
                        <StatusChip
                          tone={sendResult.status === "sent" ? "success" : "error"}
                          label={sendResult.status === "sent" ? "WhatsApp Sent" : `Failed: ${sendResult.reason || "Error"}`}
                        />
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[14px] font-semibold text-[var(--ms-error)] tabular-nums">
                    {formatINR(item.amount)}
                  </div>
                  <div className="mt-1">
                    <StatusChip
                      tone={item.status === "overdue" ? "error" : "pending"}
                      label={item.daysOverdue > 0 ? `Overdue ${item.daysOverdue}d` : item.status === "partial" ? "Partial" : "Pending"}
                    />
                  </div>
                </div>
              </MobileCard>
            );
          })}
        </div>
      )}

      {filtered.length > 0 && (
        <div className="sticky top-2 z-20">
          <PrimaryButton
            type="button"
            disabled={selectedIds.length === 0 || sending || Boolean(templateError)}
            onClick={() => setConfirmOpen(true)}
            className="w-full shadow-md"
          >
            <Send className="h-4 w-4" />
            <span>
              {sending
                ? "Sending via WhatsApp..."
                : selectedIds.length === 0
                  ? "Select tenant(s) below to send"
                  : `Send WhatsApp to ${selectedIds.length} tenant${selectedIds.length === 1 ? "" : "s"}`}
            </span>
          </PrimaryButton>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Send WhatsApp Reminders?"
        description={`Send WhatsApp rent reminder to ${selectedIds.length} selected resident(s)?`}
        confirmLabel="Send"
        onConfirm={() => void handleSend()}
      />
    </div>
  );
}
