import React from "react";
import { ArrowUpRight, Camera, Loader2, Pencil } from "lucide-react";
import { formatINR } from "@/mobile/utils/formatters";
import type { TenantStayLifecycle } from "./types";

const STRINGS = {
  room: "Room",
  bed: "Bed",
  active: "Active",
  underNotice: "Under notice",
  movedOut: "Moved out",
  owesNow: "Owes now",
  allSettled: "All dues settled",
  paidThisMonth: "Paid this month",
  of: "of",
  monthlyRent: "Monthly rent",
  depositHeld: "Deposit held",
  nextDue: "Next due",
  viewJourney: "View journey",
  edit: "Edit",
  uploadPhoto: "Upload tenant photo",
};

interface ProfileHeroCardProps {
  name: string;
  initials: string;
  phone?: string | null;
  photo?: string | null;
  photoError: boolean;
  onPhotoError: () => void;
  isUploadingPhoto: boolean;
  onTriggerPhotoUpload: () => void;
  photoInputRef: React.RefObject<HTMLInputElement | null>;
  onPhotoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  roomNo: string;
  bedNo: string;
  propertyName: string;
  stayStatus: TenantStayLifecycle;
  stayType?: string | null;
  owesNow: number;
  paidThisMonth: number;
  billedThisMonth: number;
  monthlyRent: number | null;
  depositHeld: number | null;
  nextDueLabel: string;
  onOpenJourney: () => void;
  canEdit: boolean;
  onEdit: () => void;
}

export function ProfileHeroCard({
  name,
  initials,
  phone,
  photo,
  photoError,
  onPhotoError,
  isUploadingPhoto,
  onTriggerPhotoUpload,
  photoInputRef,
  onPhotoFileChange,
  roomNo,
  bedNo,
  propertyName,
  stayStatus,
  stayType,
  owesNow,
  paidThisMonth,
  billedThisMonth,
  monthlyRent,
  depositHeld,
  nextDueLabel,
  onOpenJourney,
  canEdit,
  onEdit,
}: ProfileHeroCardProps) {
  const statusLabel =
    stayStatus === "UNDER_NOTICE"
      ? STRINGS.underNotice
      : stayStatus === "MOVED_OUT"
        ? STRINGS.movedOut
        : STRINGS.active;

  const progressPct =
    billedThisMonth > 0
      ? Math.min(100, Math.max(0, Math.round((paidThisMonth / billedThisMonth) * 100)))
      : 0;

  const whereParts = [
    roomNo && roomNo !== "—" ? `${STRINGS.room} ${roomNo}` : null,
    bedNo && bedNo !== "—" ? `${STRINGS.bed} ${bedNo}` : null,
    propertyName && propertyName !== "—" ? propertyName : null,
  ].filter(Boolean);

  return (
    <section className="ms-header-gradient rounded-[22px] p-4 sm:p-5 text-white shadow-md relative overflow-hidden">
      <input
        type="file"
        ref={photoInputRef}
        accept="image/*"
        className="hidden"
        onChange={onPhotoFileChange}
      />

      <div className="flex items-start gap-3.5">
        <div className="relative shrink-0">
          <div className="h-16 w-16 rounded-2xl overflow-hidden bg-white/15 border border-white/25 flex items-center justify-center font-bold text-lg text-white shadow-inner">
            {isUploadingPhoto ? (
              <Loader2 className="h-6 w-6 animate-spin text-white" />
            ) : photo && !photoError ? (
              <img
                src={photo}
                alt={name}
                className="h-full w-full object-cover"
                onError={onPhotoError}
              />
            ) : (
              initials
            )}
          </div>
          <button
            type="button"
            onClick={onTriggerPhotoUpload}
            disabled={isUploadingPhoto}
            aria-label={STRINGS.uploadPhoto}
            title={STRINGS.uploadPhoto}
            className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-white text-[var(--brand-700)] flex items-center justify-center shadow-md hover:opacity-95"
          >
            <Camera className="h-3 w-3" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-[19px] sm:text-[21px] font-bold tracking-tight truncate">{name}</h1>
              {whereParts.length > 0 && (
                <p className="text-[12.5px] text-white/85 truncate mt-0.5">{whereParts.join(" · ")}</p>
              )}
              {phone && <p className="text-[12px] text-white/75 tabular-nums mt-0.5">{phone}</p>}
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 px-2.5 py-1 text-[11.5px] font-semibold text-white transition"
              >
                <Pencil className="h-3 w-3" />
                {STRINGS.edit}
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-white/18 border border-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {statusLabel}
            </span>
            {stayType && stayType !== "—" && (
              <span className="inline-flex items-center rounded-full bg-white/12 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white/90">
                {stayType}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenJourney}
              className="inline-flex items-center gap-1 rounded-full bg-white text-[var(--brand-700)] px-2.5 py-0.5 text-[11px] font-semibold shadow-xs hover:opacity-95 transition"
            >
              {STRINGS.viewJourney}
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Owes now + monthly collection bar */}
      <div className="mt-4 rounded-2xl bg-black/15 border border-white/15 p-3.5 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12px] text-white/80 font-medium">{STRINGS.owesNow}</span>
          <span className="text-[22px] font-extrabold tracking-tight tabular-nums text-white">
            {owesNow > 0 ? formatINR(owesNow) : formatINR(0)}
          </span>
        </div>

        {billedThisMonth > 0 ? (
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-white/80 tabular-nums">
              <span>{STRINGS.paidThisMonth}</span>
              <span>
                {formatINR(paidThisMonth)} {STRINGS.of} {formatINR(billedThisMonth)} ({progressPct}%)
              </span>
            </div>
          </div>
        ) : owesNow <= 0 ? (
          <p className="text-[11px] text-white/80">{STRINGS.allSettled}</p>
        ) : null}
      </div>

      {/* Monthly rent / Deposit held / Next due — NEVER show Advance */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-white/10 border border-white/15 px-2.5 py-2">
          <p className="text-[10.5px] text-white/75 truncate">{STRINGS.monthlyRent}</p>
          <p className="text-[13.5px] font-bold tabular-nums mt-0.5 truncate">
            {monthlyRent && monthlyRent > 0 ? formatINR(monthlyRent) : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-white/10 border border-white/15 px-2.5 py-2">
          <p className="text-[10.5px] text-white/75 truncate">{STRINGS.depositHeld}</p>
          <p className="text-[13.5px] font-bold tabular-nums mt-0.5 truncate">
            {depositHeld && depositHeld > 0 ? formatINR(depositHeld) : "—"}
          </p>
        </div>
        <div className="rounded-xl bg-white/10 border border-white/15 px-2.5 py-2">
          <p className="text-[10.5px] text-white/75 truncate">{STRINGS.nextDue}</p>
          <p className="text-[13px] font-bold mt-0.5 truncate">
            {nextDueLabel && nextDueLabel !== "—" ? nextDueLabel : "—"}
          </p>
        </div>
      </div>
    </section>
  );
}
