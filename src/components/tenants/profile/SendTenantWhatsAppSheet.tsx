import { useEffect, useRef, useState } from "react";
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
  retry: "Retry",
  errorTitle: "Message not sent",
  offline: "You appear to be offline. Connect to the internet and try again.",
  successTitle: "WhatsApp message sent",
  errNoPhone: "This tenant has no mobile number saved.",
  errRateLimit: "Daily WhatsApp limit reached for this tenant. Try again tomorrow.",
  errTemplate: "WhatsApp template is not active yet. Use 'Open in my WhatsApp instead'.",
  errInvalidPhone: "This tenant's phone number looks invalid.",
  errDispatch: "WhatsApp could not deliver this message. Please retry.",
  errGeneric: "Could not send WhatsApp message right now. Please try again.",
  skippedOff: "WhatsApp sending is turned off on the server, so this message was not delivered.",
  skippedSandbox: "WhatsApp is in sandbox mode and this number is not on the allowlist, so the message was not delivered.",
  failedProvider: "The WhatsApp provider rejected this message. Please retry.",
};

const QUICK_SUGGESTIONS = [
  "Please update your profile details",
  "Water supply will be off today 10am–2pm",
  "Please contact me",
];

const VAGUE_MESSAGES = new Set([
  "something went wrong",
  "an unexpected error occurred. please try again later.",
  "please try again in a moment.",
  "internal server error",
  "bad request",
  "error",
]);

function phoneDigits(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.length === 10 ? `91${digits}` : digits;
}

function readErrorMessage(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((part) => readErrorMessage(part))
      .filter(Boolean)
      .join(" ")
      .trim();
  }
  if (value && typeof value === "object" && "message" in value) {
    return readErrorMessage((value as { message: unknown }).message);
  }
  return "";
}

function isVagueMessage(message: string): boolean {
  const text = message.trim().toLowerCase();
  if (!text) return true;
  if (VAGUE_MESSAGES.has(text)) return true;
  if (text === STRINGS.errGeneric.toLowerCase()) return true;
  return false;
}

function isNetworkFailure(status: number, message: string): boolean {
  if (status === 0) return true;
  return /failed to fetch|network request failed|networkerror|load failed|you appear to be offline/i.test(message);
}

/**
 * Prefer the API's own message. Known codes are only a fallback when the body
 * has no usable reason (the old toast always replaced that reason).
 */
export function mapWhatsAppSendError(err: unknown): string {
  const e = (err || {}) as {
    code?: string;
    status?: number;
    message?: unknown;
    data?: { code?: string; errorCode?: string; statusCode?: number; message?: unknown };
  };
  const data = e.data && typeof e.data === "object" ? e.data : undefined;
  const nested =
    data?.message && typeof data.message === "object" && !Array.isArray(data.message)
      ? (data.message as { code?: string; message?: unknown })
      : undefined;
  const code = String(e.code || data?.code || data?.errorCode || nested?.code || "").toUpperCase();
  const status = Number(e.status || data?.statusCode || 0) || 0;
  const serverMessage = [data?.message, nested?.message, e.message]
    .map((part) => readErrorMessage(part))
    .find((part) => part && !isVagueMessage(part)) || "";

  if (isNetworkFailure(status, `${serverMessage} ${readErrorMessage(e.message)}`)) {
    return STRINGS.offline;
  }
  if (serverMessage) return serverMessage;

  if (code === "NO_PHONE") return STRINGS.errNoPhone;
  if (code === "MESSAGE_RATE_LIMIT" || status === 429) return STRINGS.errRateLimit;
  if (code === "TEMPLATE_NOT_ACTIVE" || status === 422) return STRINGS.errTemplate;
  if (code === "INVALID_PHONE" || code === "FAILED_LOCAL") return STRINGS.errInvalidPhone;
  if (code === "INVALID_MESSAGE") return "Write a message before sending.";
  if (code === "WHATSAPP_FAILED" || status === 502 || status === 504) return STRINGS.errDispatch;
  if (status === 403) return "You don't have permission to send WhatsApp messages for this PG.";
  if (status >= 500) return `WhatsApp could not deliver this message (server error ${status}). Please retry.`;
  if (code) return `Could not send this WhatsApp message (${code}). Please retry.`;
  return STRINGS.errGeneric;
}

/** HTTP 200 statuses that mean the tenant never received the message. */
export function undeliveredWhatsAppReason(status?: string | null, serverMessage?: string | null): string | null {
  const specific = serverMessage && !isVagueMessage(serverMessage) ? serverMessage.trim() : "";
  switch (String(status || "").toUpperCase()) {
    case "SKIPPED_OFF":
      return specific || STRINGS.skippedOff;
    case "SKIPPED_SANDBOX":
      return specific || STRINGS.skippedSandbox;
    case "SKIPPED_UNAPPROVED":
    case "SKIPPED_TEMPLATE_DISABLED":
      return specific || STRINGS.errTemplate;
    case "FAILED_LOCAL":
      return specific || STRINGS.errInvalidPhone;
    case "FAILED_PROVIDER":
      return specific || STRINGS.failedProvider;
    default:
      return null;
  }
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
  const [sendError, setSendError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setMessage("");
    setSendError(null);
  }, [open, propertyId, roomTenantId]);

  useEffect(() => {
    if (!sendError || !errorRef.current?.scrollIntoView) return;
    errorRef.current.scrollIntoView({ block: "nearest" });
  }, [sendError]);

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
      setSendError(STRINGS.offline);
      return;
    }
    setSending(true);
    try {
      const res = await sendTenantWhatsAppMessage(propertyId, roomTenantId, trimmed);
      const undelivered = undeliveredWhatsAppReason(res?.status, (res as { message?: string })?.message);
      if (undelivered || res?.success === false) {
        setSendError(undelivered || STRINGS.errDispatch);
        queryClient.invalidateQueries({ queryKey: ["tenant-messaging-capabilities", propertyId, roomTenantId] });
        return;
      }
      setSendError(null);
      toast({ title: STRINGS.successTitle });
      queryClient.invalidateQueries({ queryKey: ["tenant-messaging-capabilities", propertyId, roomTenantId] });
      queryClient.invalidateQueries({ queryKey: ["tenant-timeline", propertyId] });
      queryClient.invalidateQueries({ queryKey: ["tenantActivityLogs", propertyId, tenantId] });
      onClose();
    } catch (err: unknown) {
      setSendError(mapWhatsAppSendError(err));
      queryClient.invalidateQueries({ queryKey: ["tenant-messaging-capabilities", propertyId, roomTenantId] });
    } finally {
      setSending(false);
    }
  };

  const waHref = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(trimmed || `Hi ${tenantName}, update from ${propertyName || "your PG"}:`)}`
    : undefined;

  const sendErrorBanner = sendError ? (
    <div
      ref={errorRef}
      role="alert"
      className="rounded-xl border border-[var(--ms-error-border)] bg-[var(--ms-error-bg)] p-3"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-4 w-4 text-[var(--ms-error)] shrink-0 mt-0.5" aria-hidden />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[13px] font-semibold leading-snug text-[var(--ms-error)]">{STRINGS.errorTitle}</p>
          <p className="max-h-[30vh] overflow-y-auto whitespace-normal break-words text-[12.5px] leading-relaxed text-[var(--ms-ink)]">
            {sendError}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleSend}
        disabled={sending || !trimmed || isOverLimit}
        className="mt-2.5 h-9 w-full"
      >
        {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {STRINGS.retry}
      </Button>
    </div>
  ) : null;

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title={STRINGS.title}
      description={STRINGS.description}
      footer={
        digits && !templateInactive ? (
          <div className="flex w-full flex-col gap-2.5">
            {sendErrorBanner}
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
                {STRINGS.cancel}
              </Button>
              <Button
                type="button"
                onClick={handleSend}
                disabled={!trimmed || isOverLimit || sending || leftToday === 0}
                className="gap-1.5 bg-[var(--brand-600)] text-white hover:bg-[var(--brand-700)]"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <WhatsAppIcon className="h-4 w-4" />}
                {sending ? STRINGS.sending : STRINGS.send}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex w-full items-center justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              {STRINGS.cancel}
            </Button>
          </div>
        )
      }
    >
      {!digits ? (
        <div className="space-y-3 rounded-xl border border-[var(--ms-pending-border)] bg-[var(--ms-pending-bg)] p-4">
          <p className="text-[14px] font-semibold text-[var(--ms-pending-fg)]">{STRINGS.noPhoneTitle}</p>
          <p className="text-[12.5px] text-[var(--ms-ink-2)]">{STRINGS.noPhoneDesc}</p>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onClose();
              onEditTenant();
            }}
            className="bg-[var(--brand-600)] text-white hover:bg-[var(--brand-700)]"
          >
            {STRINGS.editTenant}
          </Button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {templateInactive && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/80 p-3 dark:border-amber-800/60 dark:bg-amber-950/30">
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" />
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
                  className="cursor-pointer rounded-full border border-[var(--ms-border)] bg-[var(--ms-page)] px-2.5 py-1 text-left text-[11.5px] text-[var(--ms-ink-2)] transition hover:border-[var(--brand-600)] hover:text-[var(--brand-700)]"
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
              <span className={isOverLimit ? "font-semibold tabular-nums text-[var(--ms-error)]" : "tabular-nums"}>
                {charCount}/254
              </span>
            </div>
          </div>

          <div className="space-y-1 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-page)] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-ink-3)]">
              {STRINGS.previewLabel}
            </p>
            <p className="break-words text-[13px] leading-relaxed text-[var(--ms-ink)]">
              Hi <span className="inline-block max-w-[140px] truncate align-bottom font-semibold">{tenantName}</span>,
              update from{" "}
              <span className="inline-block max-w-[140px] truncate align-bottom font-semibold">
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
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--brand-700)] hover:underline dark:text-[var(--brand-400)]"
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
