import { formatINR } from "@/mobile/utils/formatters";

export type TenantListChipTone = "success" | "error" | "pending" | "neutral";

/** Build tel:+91… and https://wa.me/91… links from an Indian mobile number. */
export function indianMobileLinks(raw: unknown): { tel: string | null; whatsapp: string | null } {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return { tel: null, whatsapp: null };

  while (digits.startsWith("0")) digits = digits.slice(1);
  // Drop a country code only when extra digits follow it, so a 10-digit
  // local number that happens to start with 91 is left intact.
  while (digits.startsWith("91") && digits.length > 10) digits = digits.slice(2);
  while (digits.startsWith("0")) digits = digits.slice(1);

  if (digits.length < 10) return { tel: null, whatsapp: null };
  const local = digits.slice(-10);
  const full = `91${local}`;
  return {
    tel: `tel:+${full}`,
    whatsapp: `https://wa.me/${full}`,
  };
}

export function tenantPhoneRaw(t?: {
  phone?: string | null;
  mobileNumber?: string | null;
  mobileContactNumber?: string | null;
  contactNumber?: string | null;
  personalDetails?: {
    phone?: string | null;
    mobileNumber?: string | null;
    mobileContactNumber?: string | null;
  } | null;
} | null): string {
  if (!t) return "";
  const personal = t.personalDetails || {};
  const candidates = [
    t.phone,
    t.mobileNumber,
    t.mobileContactNumber,
    t.contactNumber,
    personal.phone,
    personal.mobileNumber,
    personal.mobileContactNumber,
  ];
  for (const value of candidates) {
    const text = String(value ?? "").trim();
    if (text && text !== "—") return text;
  }
  return "";
}

export function tenantListRentBadge(t?: { rentStatus?: string | null; dueAmount?: unknown } | null): {
  label: string;
  tone: TenantListChipTone;
} {
  const rentStatus = String(t?.rentStatus || "due").toLowerCase();
  const dueAmt = Number(t?.dueAmount || 0);
  const amount = Number.isFinite(dueAmt) && dueAmt > 0 ? ` ${formatINR(dueAmt)}` : "";
  if (rentStatus === "paid") return { label: "Rent paid", tone: "success" };
  if (rentStatus === "partial") return { label: `Partial${amount}`, tone: "pending" };
  if (rentStatus === "overdue") return { label: `Overdue${amount}`, tone: "error" };
  return { label: `Rent due${amount}`, tone: "pending" };
}

export function tenantListAgreementBadge(t?: { agreementStatus?: string | null } | null): {
  label: string;
  tone: TenantListChipTone;
} {
  const agrStatus = String(t?.agreementStatus || "none").toLowerCase();
  if (agrStatus === "signed") return { label: "Agreement signed", tone: "success" };
  if (agrStatus === "pending") return { label: "Agreement pending", tone: "pending" };
  return { label: "No agreement", tone: "neutral" };
}
