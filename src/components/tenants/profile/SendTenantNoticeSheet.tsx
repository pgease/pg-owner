import { useEffect, useState } from "react";
import { Loader2, Megaphone } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { createPropertyNotice } from "@/api/propertyOwner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { SegmentedTabs } from "@/mobile/components/ui/Primitives";
import { useToast } from "@/hooks/use-toast";
import { ResponsiveSheet } from "./ResponsiveSheet";

const STRINGS = {
  title: "Send notice",
  description: "Creates a formal notice visible only to this tenant.",
  noticeTitleLabel: "Notice title",
  noticeTitlePlaceholder: "e.g. Noise complaint warning",
  messageLabel: "Notice details",
  messagePlaceholder: "Write the notice text...",
  priorityLabel: "Priority",
  expiryLabel: "Expires on (optional)",
  alsoWhatsApp: "Also send on WhatsApp",
  noPhoneHint: "No mobile number saved for this tenant",
  send: "Send notice",
  sending: "Sending...",
  cancel: "Cancel",
  offline: "You appear to be offline. Connect to the internet and try again.",
  successTitle: "Notice sent to tenant",
  errGeneric: "Could not send notice right now. Please try again.",
};

type Priority = "normal" | "high" | "urgent";

export function SendTenantNoticeSheet({
  open,
  onClose,
  propertyId,
  tenantId,
  tenantName,
  hasPhone,
}: {
  open: boolean;
  onClose: () => void;
  propertyId: string;
  tenantId: string;
  tenantName: string;
  hasPhone: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [expiresAt, setExpiresAt] = useState("");
  const [sendOnWhatsApp, setSendOnWhatsApp] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setMessage("");
    setPriority("normal");
    setExpiresAt("");
    setSendOnWhatsApp(false);
  }, [open, propertyId, tenantId]);

  const titleLen = [...title].length;
  const msgLen = [...message].length;
  const valid =
    Boolean(title.trim()) &&
    Boolean(message.trim()) &&
    titleLen <= 100 &&
    msgLen <= 254;

  const handleSend = async () => {
    if (!valid || sending) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast({ title: STRINGS.offline, variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      await createPropertyNotice(propertyId, {
        title: title.trim(),
        message: message.trim(),
        priority,
        targetType: "specific_tenants",
        targetTenantIds: [tenantId],
        expiresAt: expiresAt || undefined,
        sendOnWhatsApp: hasPhone ? sendOnWhatsApp : false,
      });
      toast({
        title: STRINGS.successTitle,
        description: `Only visible to ${tenantName}`,
      });
      queryClient.invalidateQueries({ queryKey: ["propertyNotices", propertyId] });
      queryClient.invalidateQueries({ queryKey: ["tenant-timeline", propertyId] });
      queryClient.invalidateQueries({ queryKey: ["tenantActivityLogs", propertyId, tenantId] });
      onClose();
    } catch {
      toast({ title: STRINGS.errGeneric, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={STRINGS.title}
      description={STRINGS.description}
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
            {STRINGS.cancel}
          </Button>
          <Button
            type="button"
            onClick={handleSend}
            disabled={!valid || sending}
            className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white gap-1.5"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}
            {sending ? STRINGS.sending : STRINGS.send}
          </Button>
        </div>
      }
    >
      <div className="space-y-3.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <label className="font-medium text-[var(--ms-ink-2)]">{STRINGS.noticeTitleLabel}</label>
            <span className={titleLen > 100 ? "text-[var(--ms-error)] tabular-nums" : "text-[var(--ms-ink-3)] tabular-nums"}>
              {titleLen}/100
            </span>
          </div>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={STRINGS.noticeTitlePlaceholder}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <label className="font-medium text-[var(--ms-ink-2)]">{STRINGS.messageLabel}</label>
            <span className={msgLen > 254 ? "text-[var(--ms-error)] tabular-nums" : "text-[var(--ms-ink-3)] tabular-nums"}>
              {msgLen}/254
            </span>
          </div>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={STRINGS.messagePlaceholder}
            rows={3}
            className="resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[var(--ms-ink-2)] block">
            {STRINGS.priorityLabel}
          </label>
          <SegmentedTabs<Priority>
            value={priority}
            onChange={setPriority}
            tabs={[
              { id: "normal", label: "Normal" },
              { id: "high", label: "High" },
              { id: "urgent", label: "Urgent" },
            ]}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[var(--ms-ink-2)] block">
            {STRINGS.expiryLabel}
          </label>
          <Input
            type="date"
            value={expiresAt}
            min={new Date().toISOString().split("T")[0]}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-page)] p-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[var(--ms-ink)]">{STRINGS.alsoWhatsApp}</p>
            {!hasPhone && (
              <p className="text-[11.5px] text-[var(--ms-ink-3)]">{STRINGS.noPhoneHint}</p>
            )}
          </div>
          <Switch
            checked={hasPhone && sendOnWhatsApp}
            onCheckedChange={setSendOnWhatsApp}
            disabled={!hasPhone}
          />
        </div>
      </div>
    </ResponsiveSheet>
  );
}
