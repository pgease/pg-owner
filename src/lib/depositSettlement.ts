export interface DepositSource {
  securityDeposit?: number | string | null;
  roomTenant?: {
    securityDeposit?: number | string | null;
  } | null;
  deposit?: number | string | null;
  fixedDeposit?: number | string | null;
}

/**
 * Extracts a tenant's recorded security deposit in INR without inventing a placeholder amount.
 * Returns 0 when absent, empty, or non-finite.
 */
export function resolveTenantSecurityDeposit(source?: DepositSource | null): number {
  if (!source) return 0;
  const candidates = [
    source.securityDeposit,
    source.roomTenant?.securityDeposit,
    source.deposit,
    source.fixedDeposit,
  ];
  for (const val of candidates) {
    if (val === undefined || val === null || val === "") continue;
    const parsed = Number(val);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return 0;
}
