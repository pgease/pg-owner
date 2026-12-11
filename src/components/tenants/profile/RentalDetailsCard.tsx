import { useState } from "react";
import { ChevronDown, ChevronUp, Home } from "lucide-react";
import { formatINR } from "@/mobile/utils/formatters";
import { formatDate } from "@/lib/formatters";

const STRINGS = {
  title: "Rental details",
  property: "Property",
  roomNumber: "Room number",
  bed: "Bed",
  stayDuration: "Stay duration",
  rentAmount: "Rent amount",
  securityDeposit: "Security deposit",
  lockInPeriod: "Lock-in period",
  rentalType: "Rental type",
  moveInDate: "Move-in date",
  moveOutDate: "Move-out date",
  months: "months",
  month: "month",
  showMore: "Show more",
  showLess: "Show less",
};

interface RentalDetailsCardProps {
  tenant: any;
  propertyName: string;
  roomNo: string;
  bedNo: string;
  stayDuration: string;
  monthlyRent: number | null;
  securityDeposit: number | null;
}

export function RentalDetailsCard({
  tenant,
  propertyName,
  roomNo,
  bedNo,
  stayDuration,
  monthlyRent,
  securityDeposit,
}: RentalDetailsCardProps) {
  const [expanded, setExpanded] = useState(false);

  const rt = tenant?.roomTenant || tenant?.currentStay || {};
  const lockInMonths = Number(rt.lockinPeriodMonths ?? tenant?.lockinPeriodMonths ?? 0);
  const rentalTypeRaw =
    rt.rentalFrequency || tenant?.rentalFrequency || rt.stayType || tenant?.stayType || "";
  const moveInRaw =
    tenant?.joiningDate || tenant?.moveInDate || rt.startDate || tenant?.startDate;
  const moveOutRaw = tenant?.moveOutDate || rt.moveOutDate || rt.endDate;

  const rows: Array<{ label: string; value: string }> = [];

  if (propertyName && propertyName !== "—") {
    rows.push({ label: STRINGS.property, value: propertyName });
  }
  if (roomNo && roomNo !== "—") {
    rows.push({ label: STRINGS.roomNumber, value: String(roomNo) });
  }
  if (bedNo && bedNo !== "—") {
    rows.push({ label: STRINGS.bed, value: String(bedNo) });
  }
  if (stayDuration && stayDuration !== "—") {
    rows.push({ label: STRINGS.stayDuration, value: stayDuration });
  }
  if (monthlyRent && monthlyRent > 0) {
    rows.push({ label: STRINGS.rentAmount, value: formatINR(monthlyRent) });
  }
  if (securityDeposit && securityDeposit > 0) {
    rows.push({ label: STRINGS.securityDeposit, value: formatINR(securityDeposit) });
  }
  if (lockInMonths > 0) {
    rows.push({
      label: STRINGS.lockInPeriod,
      value: `${lockInMonths} ${lockInMonths === 1 ? STRINGS.month : STRINGS.months}`,
    });
  }
  if (String(rentalTypeRaw || "").trim()) {
    rows.push({ label: STRINGS.rentalType, value: String(rentalTypeRaw).trim() });
  }
  if (moveInRaw) {
    rows.push({ label: STRINGS.moveInDate, value: formatDate(moveInRaw) });
  }
  rows.push({
    label: STRINGS.moveOutDate,
    value: moveOutRaw ? formatDate(moveOutRaw) : "–",
  });

  if (rows.length === 0) return null;

  const visibleRows = expanded ? rows : rows.slice(0, 4);
  const hasMore = rows.length > 4;

  return (
    <div className="ms-card p-4 space-y-2.5">
      <div className="flex items-center gap-2">
        <span className="h-8 w-8 rounded-xl bg-[var(--ms-tone-teal-bg)] text-[var(--ms-tone-teal-fg)] flex items-center justify-center shrink-0">
          <Home className="h-4 w-4" />
        </span>
        <h3 className="text-[14px] font-semibold text-[var(--ms-ink)]">{STRINGS.title}</h3>
      </div>

      <dl className="divide-y divide-[var(--ms-divider)] text-[13px]">
        {visibleRows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 py-2">
            <dt className="text-[var(--ms-ink-3)]">{row.label}</dt>
            <dd className="font-semibold text-[var(--ms-ink)] text-right tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>

      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full pt-1 flex items-center justify-center gap-1 text-[12.5px] font-semibold text-[var(--brand-700)] dark:text-[var(--brand-400)] hover:underline cursor-pointer"
        >
          <span>{expanded ? STRINGS.showLess : STRINGS.showMore}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      )}
    </div>
  );
}
