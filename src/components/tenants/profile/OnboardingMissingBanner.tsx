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

  return (
    <div className="rounded-2xl border border-[var(--ms-pending-border)] bg-[var(--ms-pending-bg)] p-3.5 flex items-center justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        <div className="h-8 w-8 rounded-xl bg-[var(--ms-tone-amber-bg)] text-[var(--ms-tone-amber-fg)] flex items-center justify-center shrink-0 mt-0.5">
          <AlertCircle className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[var(--ms-pending-fg)]">{title}</p>
          <p className="text-[12px] text-[var(--ms-ink-2)] mt-0.5 leading-snug break-words">
            {parts.join(" · ")}
          </p>
        </div>
      </div>

      {canAct && (
        <button
          type="button"
          onClick={handlePrimaryAction}
          disabled={sending}
          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[var(--ms-card)] border border-[var(--ms-pending-border)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ms-pending-fg)] hover:opacity-90 transition cursor-pointer disabled:opacity-60"
        >
          {sending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : !kycPending && !agreementPending ? (
            <WhatsAppIcon className="h-3.5 w-3.5 text-emerald-600" />
          ) : null}
          <span>{ctaLabel}</span>
          {!sending && <ChevronRight className="h-3.5 w-3.5 opacity-70" />}
        </button>
      )}
    </div>
  );
}
