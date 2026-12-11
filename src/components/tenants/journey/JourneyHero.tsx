import { Calendar, IndianRupee, MapPin } from "lucide-react";
import type { TenantTimelineSummary } from "@/api/propertyOwner";
import { formatDate } from "@/lib/formatters";
import { formatINR } from "@/mobile/utils/formatters";

const STRINGS = {
  journeySuffix: "'s journey",
  withYou: "with you",
  active: "Active",
  underNotice: "Under notice",
  movedOut: "Moved out",
  room: "Room",
  bed: "Bed",
  since: "Since",
  paidSoFar: "Paid so far",
  payments: "Payments",
  complaints: "Complaints",
};

export function JourneyHero({ summary }: { summary: TenantTimelineSummary }) {
  const statusLabel =
    summary.status === "under_notice"
      ? STRINGS.underNotice
      : summary.status === "moved_out"
        ? STRINGS.movedOut
        : STRINGS.active;

  const locationParts = [
    summary.room ? `${STRINGS.room} ${summary.room}` : null,
    summary.bed !== null && summary.bed !== undefined && String(summary.bed) !== ""
      ? `${STRINGS.bed} ${summary.bed}`
      : null,
    summary.since ? `${STRINGS.since} ${formatDate(summary.since)}` : null,
  ].filter(Boolean);

  return (
    <section className="ms-header-gradient rounded-[22px] p-4 sm:p-5 text-white shadow-md space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] text-white/80 font-medium truncate">
            {summary.tenantName}
            {STRINGS.journeySuffix}
          </p>
          <h1 className="text-[22px] sm:text-[24px] font-extrabold tracking-tight mt-0.5">
            {summary.durationLabel} {STRINGS.withYou}
          </h1>
          {locationParts.length > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-white/85 flex-wrap">
              <MapPin className="h-3.5 w-3.5 shrink-0 opacity-80" />
              <span>{locationParts.join(" · ")}</span>
            </p>
          )}
        </div>
        <span className="shrink-0 inline-flex items-center rounded-full bg-white/18 border border-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
          {statusLabel}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-white/12 border border-white/15 px-3 py-2.5">
          <p className="text-[10.5px] text-white/75 flex items-center gap-1">
            <IndianRupee className="h-3 w-3 opacity-80" />
            <span className="truncate">{STRINGS.paidSoFar}</span>
          </p>
          <p className="text-[15px] font-bold tabular-nums mt-0.5 truncate">
            {formatINR(summary.paidSoFar || 0)}
          </p>
        </div>
        <div className="rounded-xl bg-white/12 border border-white/15 px-3 py-2.5">
          <p className="text-[10.5px] text-white/75 truncate">{STRINGS.payments}</p>
          <p className="text-[15px] font-bold tabular-nums mt-0.5">{summary.paymentsCount || 0}</p>
        </div>
        <div className="rounded-xl bg-white/12 border border-white/15 px-3 py-2.5">
          <p className="text-[10.5px] text-white/75 flex items-center gap-1">
            <Calendar className="h-3 w-3 opacity-80" />
            <span className="truncate">{STRINGS.complaints}</span>
          </p>
          <p className="text-[15px] font-bold tabular-nums mt-0.5">{summary.complaintsCount || 0}</p>
        </div>
      </div>
    </section>
  );
}
