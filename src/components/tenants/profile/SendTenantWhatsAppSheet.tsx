import { useEffect, useState } from "react";
import { AlertCircle, ExternalLink, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { sendTenantWhatsAppMessage, type TenantMessagingCapabilities } from "@/api/propertyOwner";
import { useToast } from "@/hooks/use-toast";
import { ResponsiveSheet } from "./ResponsiveSheet";

const STRINGS = {
  title: "Send WhatsApp message",
  description: "Sent on WhatsApp from PG Ease's number",
  noPhoneTitle: "No mobile number saved",
  noPhoneDesc: "Add a mobile number in Edit tenant to send WhatsApp messages.",
  editTenant: "Edit tenant",
  templateInactiveTitle: "WhatsApp template is not active yet",
  templateInactiveDesc: "The approved PG update template is pending activation. You can still message this tenant from your own WhatsApp.",
  suggestionsLabel: "Quick suggestions",
  placeholder: "Write a short update for the tenant...",
  previewLabel: "Preview",
  sentCaption: "Sent on WhatsApp from PG Ease's number",
  leftToday: "left today",
  openMyWhatsApp: "Open in my WhatsApp instead",
  send: "Send on WhatsApp",
  sending: "Sending...",
  cancel: "Cancel",
  offline: "You appear to be offline. Connect to the internet and try again.",
  successTitle: "WhatsApp message sent",
  errNoPhone: "This tenant has no mobile number saved.",
  errRateLimit: "Daily WhatsApp limit reached for this tenant. Try again tomorrow.",
  errTemplate: "WhatsApp template is not active yet. Use 'Open in my WhatsApp instead'.",
  errInvalidPhone: "This tenant's phone number looks invalid.",
  errGeneric: "Could not send WhatsApp message right now. Please try again.",
};

const QUICK_SUGGESTIONS = [
  "Please update your profile details",
  "Water supply will be off today 10am–2pm",
  "Please contact me",
];

function phoneDigits(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.length === 10 ? `91${digits}` : digits;
}

function mapWhatsAppError(err: any): string {
  const code = String(err?.code || err?.data?.code || "").toUpperCase();
  if (code === "NO_PHONE") return STRINGS.errNoPhone;
  if (code === "MESSAGE_RATE_LIMIT" || err?.status === 429) return STRINGS.errRateLimit;
  if (code === "TEMPLATE_NOT_ACTIVE" || err?.status === 422) return STRINGS.errTemplate;
  if (code === "INVALID_PHONE") return STRINGS.errInvalidPhone;
  return STRINGS.errGeneric;
}

export function SendTenantWhatsAppSheet({
  open,
  onClose,
  propertyId,
  roomTenantId,
  tenantId,
  tenantName,
  propertyName,
  phone,
  capabilities,
  onEditTenant,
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
  onEditTenant: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMessage("");
  }, [open, propertyId, roomTenantId]);

  const digits = phoneDigits(phone);
  const templateInactive =
    Boolean(digits) &&
    capabilities?.whatsapp?.available === false &&
    String(capabilities.whatsapp.reason || "").toLowerCase().includes("template");
  const leftToday = capabilities?.limits?.whatsappLeftToday;

  const trimmed = message.trim();
  const charCount = [...message].length;
  const isOverLimit = charCount > 254;

  const handleSend = async () => {
    if (!trimmed || isOverLimit || sending) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast({ title: STRINGS.offline, variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      await sendTenantWhatsAppMessage(propertyId, roomTenantId, trimmed);
      toast({ title: STRINGS.successTitle });
      queryClient.invalidateQueries({ queryKey: ["tenant-messaging-capabilities", propertyId, roomTenantId] });
      queryClient.invalidateQueries({ queryKey: ["tenant-timeline", propertyId] });
      queryClient.invalidateQueries({ queryKey: ["tenantActivityLogs", propertyId, tenantId] });
      onClose();
    } catch (err: any) {
      toast({ title: mapWhatsAppError(err), variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const waHref = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(trimmed || `Hi ${tenantName}, update from ${propertyName || "your PG"}:`)}`
    : undefined;

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={STRINGS.title}
      description={STRINGS.description}
      footer={
        digits && !templateInactive ? (
          <div className="flex items-center justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
              {STRINGS.cancel}
            </Button>
            <Button
              type="button"
              onClick={handleSend}
              disabled={!trimmed || isOverLimit || sending || leftToday === 0}
              className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white gap-1.5"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <WhatsAppIcon className="h-4 w-4" />}
              {sending ? STRINGS.sending : STRINGS.send}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-end w-full">
            <Button type="button" variant="outline" onClick={onClose}>
              {STRINGS.cancel}
            </Button>
          </div>
        )
      }
    >
      {!digits ? (
        <div className="rounded-xl border border-[var(--ms-pending-border)] bg-[var(--ms-pending-bg)] p-4 space-y-3">
          <p className="text-[14px] font-semibold text-[var(--ms-pending-fg)]">{STRINGS.noPhoneTitle}</p>
          <p className="text-[12.5px] text-[var(--ms-ink-2)]">{STRINGS.noPhoneDesc}</p>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onClose();
              onEditTenant();
            }}
            className="bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white"
          >
            {STRINGS.editTenant}
          </Button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {templateInactive && (
            <div className="rounded-xl border-l-4 border-l-amber-500 border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-3 flex items-start gap-2.5">
              <AlertCircle className="h-4.5 w-4.5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-[12px]">
                <p className="font-semibold text-amber-950 dark:text-amber-200">{STRINGS.templateInactiveTitle}</p>
                <p className="text-amber-800 dark:text-amber-300/90">{STRINGS.templateInactiveDesc}</p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[11.5px] font-medium text-[var(--ms-ink-3)]">{STRINGS.suggestionsLabel}</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setMessage(chip)}
                  className="rounded-full border border-[var(--ms-border)] bg-[var(--ms-page)] px-2.5 py-1 text-[11.5px] text-[var(--ms-ink-2)] hover:border-[var(--brand-600)] hover:text-[var(--brand-700)] transition cursor-pointer text-left"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={STRINGS.placeholder}
              rows={3}
              className="resize-none text-[13.5px]"
            />
            <div className="flex items-center justify-between text-[11.5px] text-[var(--ms-ink-3)]">
              <span>{typeof leftToday === "number" ? `${leftToday} ${STRINGS.leftToday}` : ""}</span>
              <span className={isOverLimit ? "text-[var(--ms-error)] font-semibold tabular-nums" : "tabular-nums"}>
                {charCount}/254
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-page)] p-3 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-ink-3)]">
              {STRINGS.previewLabel}
            </p>
            <p className="text-[13px] text-[var(--ms-ink)] leading-relaxed break-words">
              Hi <span className="font-semibold truncate inline-block max-w-[140px] align-bottom">{tenantName}</span>,
              update from{" "}
              <span className="font-semibold truncate inline-block max-w-[140px] align-bottom">
                {propertyName || "PG"}
              </span>
              : {trimmed || "…"}
            </p>
            <p className="text-[11px] text-[var(--ms-ink-3)]">{STRINGS.sentCaption}</p>
          </div>

          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--brand-700)] dark:text-[var(--brand-400)] hover:underline"
            >
              <span>{STRINGS.openMyWhatsApp}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}
    </ResponsiveSheet>
  );
}
