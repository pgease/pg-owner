import { useState } from "react";
import { AlertCircle, ChevronRight, Loader2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

const STRINGS = {
  onboardingPending: "Onboarding pending",
  missingDetailsTitle: "Profile details missing",
  missingPrefix: "Missing:",
  kycPendingReason: "Aadhaar KYC not completed yet",
  agreementPendingReason: "Rental agreement pending signature",
  remind: "Remind",
  requestDetails: "Request details",
};

interface OnboardingMissingBannerProps {
  tenant: any;
  tenantName: string;
  phone?: string | null;
  propertyName: string;
  stayStatus: "ACTIVE" | "UNDER_NOTICE" | "MOVED_OUT";
  isKycDone: boolean;
  hasSignedAgreement: boolean;
  hasAgreement: boolean;
  onRemindKyc: () => Promise<void> | void;
  onRemindAgreement: () => Promise<void> | void;
  onRequestProfileDetails?: () => void;
}

function phoneDigits(raw?: string | null) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.length === 10 ? `91${digits}` : digits;
}

export function computeMissingProfileFields(tenant: any, isKycDone: boolean): string[] {
  if (!tenant) return [];
  const tObj = tenant.tenant || {};
  const pd = tenant.personalDetails || tObj.personalDetails || {};
  const kycInfo = tenant.kycInfo || tObj.kycInfo || {};
  const missing: string[] = [];

  const email = tenant.email || tObj.email || pd.email;
  if (!String(email || "").trim()) missing.push("Email");

  const address =
    tenant.permanentAddress ||
    tenant.currentAddress ||
    tenant.address ||
    tObj.permanentAddress ||
    tObj.currentAddress ||
    tObj.address ||
    pd.permanentAddress ||
    pd.currentAddress ||
    pd.address;
  if (!String(address || "").trim()) missing.push("Address");

  const govtId =
    tenant.govtIdNumber ||
    tenant.aadhaarNumber ||
    tObj.govtIdNumber ||
    pd.govtIdNumber ||
    kycInfo.idNumber ||
    kycInfo.aadhaarNumber;
  if (!String(govtId || "").trim() && !isKycDone) missing.push("ID number");

  const idPhoto =
    tenant.govtIdUrl ||
    tenant.documentUrl ||
    tenant.idProofUrl ||
    kycInfo.documentUrl ||
    kycInfo.frontImageUrl ||
    pd.govtIdUrl;
  if (!String(idPhoto || "").trim() && !isKycDone) missing.push("ID photo");

  const photo =
    tenant.imageUrl ||
    tenant.avatarUrl ||
    tenant.selfieUrl ||
    tenant.photoUrl ||
    tObj.imageUrl ||
    tObj.avatarUrl ||
    tObj.selfieUrl;
  if (!String(photo || "").trim()) missing.push("Photo");

  const emergency =
    tenant.emergencyContact ||
    pd.emergencyContactPhone ||
    pd.emergencyContactName ||
    tObj.emergencyContact;
  if (!String(emergency || "").trim()) missing.push("Emergency contact");

  return missing;
}

export function OnboardingMissingBanner({
  tenant,
  tenantName,
  phone,
  propertyName,
  stayStatus,
  isKycDone,
  hasSignedAgreement,
  hasAgreement,
  onRemindKyc,
  onRemindAgreement,
  onRequestProfileDetails,
}: OnboardingMissingBannerProps) {
  const [sending, setSending] = useState(false);

  if (stayStatus === "MOVED_OUT") return null;

  const missingFields = computeMissingProfileFields(tenant, isKycDone);
  const kycPending = !isKycDone;
  const agreementPending = hasAgreement && !hasSignedAgreement;

  if (!kycPending && !agreementPending && missingFields.length === 0) {
    return null;
  }

  // Pick single most important onboarding reason first
  const title = kycPending || agreementPending ? STRINGS.onboardingPending : STRINGS.missingDetailsTitle;
  const parts: string[] = [];
  if (kycPending) parts.push(STRINGS.kycPendingReason);
  if (agreementPending) parts.push(STRINGS.agreementPendingReason);
  if (missingFields.length > 0) parts.push(`${STRINGS.missingPrefix} ${missingFields.join(", ")}`);

  const digits = phoneDigits(phone);

  const handlePrimaryAction = async () => {
    if (sending) return;
    if (kycPending) {
      setSending(true);
      try {
        await onRemindKyc();
      } finally {
        setSending(false);
      }
      return;
    }
    if (agreementPending) {
      setSending(true);
      try {
        await onRemindAgreement();
      } finally {
        setSending(false);
      }
      return;
    }
    if (digits) {
      const msg = encodeURIComponent(
        `Hi ${tenantName}, please complete your profile details (${missingFields.join(", ")}) for ${propertyName || "your PG"} on PG Ease: https://tenant.pgease.com/profile`,
      );
      window.open(`https://wa.me/${digits}?text=${msg}`, "_blank", "noopener,noreferrer");
    }
    onRequestProfileDetails?.();
  };

  const canAct = kycPending || agreementPending || Boolean(digits);
  const ctaLabel = kycPending || agreementPending ? STRINGS.remind : STRINGS.requestDetails;

  const [dismissed, setDismissed] = useState(false);

  const checklist = [
    { label: "Aadhaar KYC", done: !kycPending },
    { label: "Agreement", done: !agreementPending },
    { label: "Photo", done: Boolean((tenant as any)?.photoUrl || (tenant as any)?.profilePhotoUrl) },
    {
      label: "Emergency contact",
      done: Boolean((tenant as any)?.emergencyContactName || (tenant as any)?.emergencyContactPhone),
    },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const allDone = doneCount === checklist.length;

  if (dismissed || allDone) return null;

  return (
    <div className="rounded-2xl border border-[var(--ms-pending-border)] bg-[var(--ms-pending-bg)]/70 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-[var(--ms-tone-amber-bg)] text-[var(--ms-tone-amber-fg)] flex items-center justify-center shrink-0">
            <AlertCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-[var(--ms-pending-fg)]">{title}</p>
            <p className="text-[11.5px] text-[var(--ms-ink-3)] tabular-nums">
              {doneCount} of {checklist.length} done
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="text-[11.5px] font-medium text-[var(--ms-ink-3)] px-1.5 py-0.5 cursor-pointer"
        >
          Dismiss
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {checklist.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-1.5 text-[12px] text-[var(--ms-ink-2)]"
          >
            <span
              className={`h-4 w-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                item.done
                  ? "bg-[var(--ms-success-bg)] text-[var(--ms-success)]"
                  : "bg-[var(--ms-card)] text-[var(--ms-pending-fg)] border border-[var(--ms-pending-border)]"
              }`}
            >
              {item.done ? "✓" : "✗"}
            </span>
            <span className="truncate">{item.label}</span>
          </div>
        ))}
      </div>

      {canAct && (
        <button
          type="button"
          onClick={handlePrimaryAction}
          disabled={sending}
          className="w-full h-10 rounded-xl bg-[var(--ms-brand-600)] text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          <span>{sending ? "Sending…" : "Complete now"}</span>
          {!sending && <ChevronRight className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
