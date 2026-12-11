import { IndianRupee, MessageCircle, MoreHorizontal, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { cn } from "@/lib/utils";
import type { TenantStayLifecycle } from "./types";

const STRINGS = {
  call: "Call",
  whatsapp: "WhatsApp",
  recordPayment: "Record payment",
  more: "More",
};

interface ProfileQuickActionsProps {
  phone?: string | null;
  stayStatus: TenantStayLifecycle;
  canRecordPayment: boolean;
  onRecordPayment: () => void;
  onOpenMore: () => void;
  onWhatsAppQuickMessage?: () => void;
}

function phoneDigits(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.length === 10 ? `91${digits}` : digits;
}

export function ProfileQuickActions({
  phone,
  stayStatus,
  canRecordPayment,
  onRecordPayment,
  onOpenMore,
  onWhatsAppQuickMessage,
}: ProfileQuickActionsProps) {
  const cleanDigits = phoneDigits(phone);
  const showCall = Boolean(cleanDigits);
  const showWhatsApp = Boolean(cleanDigits);
  const showRecord = stayStatus !== "MOVED_OUT" && canRecordPayment;

  return (
    <div className="flex items-stretch justify-around gap-2 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] p-3 shadow-xs">
      {showCall && (
        <a
          href={`tel:+${cleanDigits}`}
          aria-label={STRINGS.call}
          className="flex flex-1 min-w-0 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-[var(--ms-page)] transition"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)]">
            <Phone className="h-4.5 w-4.5" />
          </span>
          <span className="text-[11.5px] font-semibold text-[var(--ms-ink)] truncate">
            {STRINGS.call}
          </span>
        </a>
      )}

      {showWhatsApp &&
        (onWhatsAppQuickMessage ? (
          <button
            type="button"
            onClick={onWhatsAppQuickMessage}
            aria-label={STRINGS.whatsapp}
            className="flex flex-1 min-w-0 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-[var(--ms-page)] transition cursor-pointer"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <WhatsAppIcon className="h-4.5 w-4.5" />
            </span>
            <span className="text-[11.5px] font-semibold text-[var(--ms-ink)] truncate">
              {STRINGS.whatsapp}
            </span>
          </button>
        ) : (
          <a
            href={`https://wa.me/${cleanDigits}`}
            target="_blank"
            rel="noreferrer"
            aria-label={STRINGS.whatsapp}
            className="flex flex-1 min-w-0 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-[var(--ms-page)] transition"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <MessageCircle className="h-4.5 w-4.5" />
            </span>
            <span className="text-[11.5px] font-semibold text-[var(--ms-ink)] truncate">
              {STRINGS.whatsapp}
            </span>
          </a>
        ))}

      {showRecord && (
        <button
          type="button"
          onClick={onRecordPayment}
          aria-label={STRINGS.recordPayment}
          className="flex flex-1 min-w-0 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-[var(--ms-page)] transition cursor-pointer"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-600)] text-white shadow-sm">
            <IndianRupee className="h-4.5 w-4.5" />
          </span>
          <span className={cn("text-[11.5px] font-semibold text-[var(--brand-700)] dark:text-[var(--brand-400)] truncate")}>
            {STRINGS.recordPayment}
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={onOpenMore}
        aria-label={STRINGS.more}
        className="flex flex-1 min-w-0 flex-col items-center gap-1.5 rounded-xl py-1.5 hover:bg-[var(--ms-page)] transition cursor-pointer"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ms-page)] text-[var(--ms-ink-2)] border border-[var(--ms-border)]">
          <MoreHorizontal className="h-4.5 w-4.5" />
        </span>
        <span className="text-[11.5px] font-semibold text-[var(--ms-ink)] truncate">
          {STRINGS.more}
        </span>
      </button>
    </div>
  );
}
