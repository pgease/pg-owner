import { useEffect, useState } from "react";
import { Bell, Loader2, Smartphone } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { sendTenantPush, type TenantMessagingCapabilities } from "@/api/propertyOwner";
import { useToast } from "@/hooks/use-toast";
import { ResponsiveSheet } from "./ResponsiveSheet";

const STRINGS = {
  title: "Push notification",
  description: "Shows on the tenant's phone and in their Notifications tab.",
  noAppTitle: "Tenant hasn't installed the app",
  noAppDesc: "Once they sign in to PG Ease on their phone, push alerts will appear here.",
  inviteWhatsApp: "Send app invite on WhatsApp",
  titleLabel: "Title",
  titlePlaceholder: "e.g. Gate timing update",
  bodyLabel: "Message",
  bodyPlaceholder: "Write a brief message for their phone notification...",
  previewLabel: "Phone notification preview",
  appTag: "PG Ease",
  leftToday: "left today",
  send: "Send notification",
  sending: "Sending...",
  cancel: "Cancel",
  offline: "You appear to be offline. Connect to the internet and try again.",
  successTitle: "Notification sent to tenant",
  errNoApp: "Tenant hasn't installed / opened the PG Ease app yet.",
  errRateLimit: "Daily notification limit reached for this tenant.",
  errGeneric: "Could not send notification right now. Please try again.",
};

function phoneDigits(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.length === 10 ? `91${digits}` : digits;
}

function mapPushError(err: any): string {
  const code = String(err?.code || err?.data?.code || "").toUpperCase();
  if (code === "NO_APP" || err?.status === 409) return STRINGS.errNoApp;
  if (code === "MESSAGE_RATE_LIMIT" || err?.status === 429) return STRINGS.errRateLimit;
  return STRINGS.errGeneric;
}

export function SendTenantPushSheet({
  open,
  onClose,
  propertyId,
  roomTenantId,
  tenantId,
  tenantName,
  propertyName,
  phone,
  capabilities,
}: {
  open: boolean;
  onClose: () => void;
  propertyId: string;
  roomTenantId: string;
  tenantId: string;
  tenantName: string;
  propertyName: string;
  phone?: string | null;
  capabilities?: TenantMessagingCapabilities;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setBody("");
  }, [open, propertyId, roomTenantId]);

  const noApp = capabilities?.push?.available === false;
  const digits = phoneDigits(phone);
  const leftToday = capabilities?.limits?.pushLeftToday;
  const titleLen = [...title].length;
  const bodyLen = [...body].length;
  const valid =
    Boolean(title.trim()) &&
    Boolean(body.trim()) &&
    titleLen <= 60 &&
    bodyLen <= 180;

  const handleSend = async () => {
    if (!valid || sending) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast({ title: STRINGS.offline, variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      await sendTenantPush(propertyId, roomTenantId, {
        title: title.trim(),
        body: body.trim(),
      });
      toast({ title: STRINGS.successTitle });
      queryClient.invalidateQueries({ queryKey: ["tenant-messaging-capabilities", propertyId, roomTenantId] });
      queryClient.invalidateQueries({ queryKey: ["tenantActivityLogs", propertyId, tenantId] });
      onClose();
    } catch (err: any) {
      toast({ title: mapPushError(err), variant: "destructive" });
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
        noApp ? (
          <div className="flex items-center justify-end w-full">
            <Button type="button" variant="outline" onClick={onClose}>
              {STRINGS.cancel}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
              {STRINGS.cancel}
            </Button>
            <Button
              type="button"
              onClick={handleSend}
              disabled={!valid || sending || leftToday === 0}
              className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white gap-1.5"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
              {sending ? STRINGS.sending : STRINGS.send}
            </Button>
          </div>
        )
      }
    >
      {noApp ? (
        <div className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-page)] p-4 space-y-3">
          <div className="flex items-start gap-3">
            <span className="h-9 w-9 rounded-xl bg-[var(--ms-tone-sky-bg)] text-[var(--ms-tone-sky-fg)] flex items-center justify-center shrink-0">
              <Smartphone className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-[var(--ms-ink)]">{STRINGS.noAppTitle}</p>
              <p className="text-[12.5px] text-[var(--ms-ink-3)] mt-0.5">{STRINGS.noAppDesc}</p>
            </div>
          </div>
          {digits && (
            <Button type="button" size="sm" asChild className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white gap-1.5">
              <a
                href={`https://wa.me/${digits}?text=${encodeURIComponent(
                  `Hi ${tenantName}, please download and sign in to the PG Ease app for ${propertyName || "your PG"} updates & rent receipts: https://tenant.pgease.com`,
                )}`}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon className="h-4 w-4" />
                {STRINGS.inviteWhatsApp}
              </a>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <label className="font-medium text-[var(--ms-ink-2)]">{STRINGS.titleLabel}</label>
              <span className={titleLen > 60 ? "text-[var(--ms-error)] tabular-nums" : "text-[var(--ms-ink-3)] tabular-nums"}>
                {titleLen}/60
              </span>
            </div>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={STRINGS.titlePlaceholder}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <label className="font-medium text-[var(--ms-ink-2)]">{STRINGS.bodyLabel}</label>
              <span className={bodyLen > 180 ? "text-[var(--ms-error)] tabular-nums" : "text-[var(--ms-ink-3)] tabular-nums"}>
                {bodyLen}/180
              </span>
            </div>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={STRINGS.bodyPlaceholder}
              rows={3}
              className="resize-none"
            />
            {typeof leftToday === "number" && (
              <p className="text-[11.5px] text-[var(--ms-ink-3)]">{leftToday} {STRINGS.leftToday}</p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-page)] p-3.5 space-y-1.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ms-ink-3)]">
              {STRINGS.previewLabel}
            </p>
            <div className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-3 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--ms-ink-3)]">
                <span className="font-semibold text-[var(--brand-700)] dark:text-[var(--brand-400)]">
                  {STRINGS.appTag} · {propertyName || "PG"}
                </span>
                <span>now</span>
              </div>
              <p className="text-[13px] font-semibold text-[var(--ms-ink)] truncate">
                {title.trim() || STRINGS.titlePlaceholder}
              </p>
              <p className="text-[12px] text-[var(--ms-ink-2)] line-clamp-2 break-words">
                {body.trim() || STRINGS.bodyPlaceholder}
              </p>
            </div>
          </div>
        </div>
      )}
    </ResponsiveSheet>
  );
}
