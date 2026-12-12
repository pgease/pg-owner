export function formatPlanBedChip(input: {
  isLoading?: boolean;
  planState?: string;
  planBeds: number;
  bedsInUse: number;
  daysLeft?: number;
}): string {
  if (input.isLoading) return "Plan";
  const state = input.planState ?? "";
  const days = Math.max(0, Math.floor(Number(input.daysLeft ?? 0) || 0));
  if (state === "none") return "Plan required";
  if (state === "expired") return "Plan expired · Renew";
  if (state === "trial") return `Trial · ${days}d left`;

  const planBeds = Math.max(0, Math.floor(Number(input.planBeds) || 0));
  const inUse = Math.max(0, Math.floor(Number(input.bedsInUse) || 0));
  if (planBeds > 0) {
    const noun = planBeds === 1 ? "bed" : "beds";
    const base = `Plan: ${planBeds} ${noun} · ${inUse} in use`;
    return inUse > planBeds ? `${base} – Add beds` : base;
  }
  return `Plan · ${inUse} in use`;
}

/** Owner-facing label for KYC credits. */
export function formatKycChip(credits: number | undefined, low: boolean): string {
  if (credits === undefined) return "KYC: —";
  if (credits === 0 || low) return `KYC: ${credits} · Top up`;
  return `KYC: ${credits}`;
}

/** Owner-facing label for agreement credits. Replaces the "KYC+Agr" abbreviation. */
export function formatRentAgreementChip(credits: number | undefined, low: boolean): string {
  if (credits === undefined) return "Rent Agreement: —";
  if (credits === 0 || low) return `Rent Agreement: ${credits} · Top up`;
  return `Rent Agreement: ${credits}`;
}
