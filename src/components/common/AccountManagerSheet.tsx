import React from "react";
import { Calendar, Clock, Mail, MessageCircle, Phone } from "lucide-react";
import type { AccountManagerPublicView } from "@/api/propertyOwner";
import { ResponsiveSheet } from "@/components/tenants/profile/ResponsiveSheet";
import { Button } from "@/components/ui/button";
import { useSupportLinks } from "@/hooks/useSupportLinks";

const STRINGS = {
  title: "Meet your account manager",
  subtitle: "Your personal guide to set up and grow your PG",
  call: "Call",
  whatsapp: "WhatsApp",
  email: "Email",
  bookDemo: "Book a demo",
};

function phoneDigits(raw?: string | null): string {
  const d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  return d.length === 10 ? `91${d}` : d;
}

export interface AccountManagerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  managerOverride?: AccountManagerPublicView | null;
}

export const AccountManagerSheet: React.FC<AccountManagerSheetProps> = ({
  open,
  onOpenChange,
  managerOverride,
}) => {
  const {
    manager: resolvedManager,
    ownerName,
    pgName,
    openBookDemo,
  } = useSupportLinks();

  const manager = managerOverride !== undefined ? managerOverride : resolvedManager;
  if (!manager) return null;

  const initials = manager.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const waDigits = phoneDigits(manager.whatsappPhone || manager.phone);
  const waText = encodeURIComponent(
    `Hi ${manager.name}, I'm ${ownerName}${pgName ? ` from ${pgName}` : ""}. I need help with my PG Ease account.`,
  );

  return (
    <ResponsiveSheet
      open={open}
      onClose={() => onOpenChange(false)}
      title={STRINGS.title}
      description={STRINGS.subtitle}
      footer={
        <Button
          type="button"
          onClick={() => {
            onOpenChange(false);
            openBookDemo();
          }}
          className="w-full h-11 rounded-xl bg-[var(--brand-600)] hover:bg-[var(--brand-700)] text-white font-semibold gap-2"
        >
          <Calendar className="h-4 w-4" />
          <span>{STRINGS.bookDemo}</span>
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Identity Card */}
        <div className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-page)] p-4 flex items-center gap-3.5">
          {manager.photoUrl ? (
            <img
              src={manager.photoUrl}
              alt={manager.name}
              className="h-16 w-16 rounded-2xl object-cover border border-[var(--ms-border)] shrink-0"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)] border border-[var(--ms-brand-100)] flex items-center justify-center font-bold text-xl shrink-0">
              {initials || "AM"}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <h4 className="text-[16px] font-bold text-[var(--ms-ink)] truncate">
              {manager.name}
            </h4>
            {manager.designation && (
              <p className="text-[12.5px] font-medium text-[var(--brand-700)] dark:text-[var(--brand-400)] truncate">
                {manager.designation}
              </p>
            )}
            {manager.workingHours && (
              <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--ms-ink-3)]">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{manager.workingHours}</span>
              </p>
            )}
            {Array.isArray(manager.languages) && manager.languages.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {manager.languages.map((lang) => (
                  <span
                    key={lang}
                    className="rounded-full border border-[var(--ms-border)] bg-[var(--ms-card)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ms-ink-2)]"
                  >
                    {lang}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 3 Round Contact Actions */}
        <div className="grid grid-cols-3 gap-2">
          <a
            href={`tel:${manager.phone}`}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] py-3 hover:bg-[var(--ms-page)] transition"
          >
            <span className="h-11 w-11 rounded-full bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)] flex items-center justify-center">
              <Phone className="h-4.5 w-4.5" />
            </span>
            <span className="text-[12px] font-semibold text-[var(--ms-ink)]">{STRINGS.call}</span>
          </a>

          {waDigits ? (
            <a
              href={`https://wa.me/${waDigits}?text=${waText}`}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] py-3 hover:bg-[var(--ms-page)] transition"
            >
              <span className="h-11 w-11 rounded-full bg-[var(--ms-tone-emerald-bg)] text-[var(--ms-tone-emerald-fg)] flex items-center justify-center">
                <MessageCircle className="h-4.5 w-4.5" />
              </span>
              <span className="text-[12px] font-semibold text-[var(--ms-ink)]">
                {STRINGS.whatsapp}
              </span>
            </a>
          ) : null}

          {manager.email ? (
            <a
              href={`mailto:${manager.email}?subject=${encodeURIComponent(`PG Ease help request${pgName ? ` - ${pgName}` : ""}`)}`}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-card)] py-3 hover:bg-[var(--ms-page)] transition"
            >
              <span className="h-11 w-11 rounded-full bg-[var(--ms-tone-indigo-bg)] text-[var(--ms-tone-indigo-fg)] flex items-center justify-center">
                <Mail className="h-4.5 w-4.5" />
              </span>
              <span className="text-[12px] font-semibold text-[var(--ms-ink)]">
                {STRINGS.email}
              </span>
            </a>
          ) : null}
        </div>
      </div>
    </ResponsiveSheet>
  );
};
