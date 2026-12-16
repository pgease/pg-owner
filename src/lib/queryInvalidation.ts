import type { QueryClient } from "@tanstack/react-query";

export const queryKeys = {
  rentDashboard: ["rent-collection-dashboard"] as const,
  rentHistory: ["rent-collection-history"] as const,
  reminderEligibility: ["rent-reminder-eligibility"] as const,
  reminderCandidates: ["rent-reminder-candidates"] as const,
  paymentVerifications: ["payment-verifications"] as const,
  tenantAllDues: ["tenant-all-dues"] as const,
  electricityDues: ["electricityDues"] as const,
  propertyFinanceSummary: ["propertyFinanceSummary"] as const,
  dashboardDetails: ["dashboard-details"] as const,
  dashboardKpis: ["dashboard-kpis"] as const,
  monthlyOwnerKpis: ["monthly-owner-kpis"] as const,
  financeSummary: ["finance-summary"] as const,
  propertySummary: ["property-summary"] as const,
  propertyTenants: ["propertyTenants"] as const,
  property: ["property"] as const,
  creditBalance: ["creditBalance"] as const,
  creditPacks: ["creditPacks"] as const,
  kycApplications: ["kyc-applications"] as const,
  kycApplicationsCamel: ["kycApplications"] as const,
  rentalAgreements: ["rental-agreements"] as const,
  propertyNotices: ["property-notices"] as const,
  inventory: ["inventory"] as const,
  inventoryTemplates: ["inventory-templates"] as const,
  roomInventory: ["room-inventory"] as const,
  complaints: ["complaints"] as const,
};

export interface InvalidateContext {
  tenantId?: string | null;
  roomTenantId?: string | null;
}

export function invalidateDashboard(qc: QueryClient, propertyId?: string | null) {
  void qc.invalidateQueries({ queryKey: queryKeys.propertyFinanceSummary });
  void qc.invalidateQueries({ queryKey: queryKeys.dashboardDetails });
  void qc.invalidateQueries({ queryKey: queryKeys.dashboardKpis });
  void qc.invalidateQueries({ queryKey: queryKeys.monthlyOwnerKpis });
  void qc.invalidateQueries({ queryKey: queryKeys.financeSummary });
  void qc.invalidateQueries({ queryKey: queryKeys.propertySummary });
  if (propertyId) {
    void qc.invalidateQueries({ queryKey: ["dashboard-details", propertyId] });
  }
}

export function invalidateMoney(
  qc: QueryClient,
  propertyId?: string | null,
  ctx?: InvalidateContext,
) {
  void qc.invalidateQueries({ queryKey: queryKeys.rentDashboard });
  void qc.invalidateQueries({ queryKey: queryKeys.rentHistory });
  void qc.invalidateQueries({ queryKey: queryKeys.reminderEligibility });
  void qc.invalidateQueries({ queryKey: queryKeys.reminderCandidates });
  void qc.invalidateQueries({ queryKey: queryKeys.paymentVerifications });
  void qc.invalidateQueries({ queryKey: queryKeys.tenantAllDues });
  void qc.invalidateQueries({ queryKey: queryKeys.electricityDues });
  void qc.invalidateQueries({ queryKey: ["tenant-activity-logs"] });
  void qc.invalidateQueries({ queryKey: ["activityLogs"] });
  if (propertyId && ctx?.tenantId) {
    void qc.invalidateQueries({ queryKey: ["property", propertyId, "tenants", ctx.tenantId] });
  }
  if (propertyId && ctx?.roomTenantId) {
    void qc.invalidateQueries({ queryKey: ["electricityDues", propertyId, ctx.roomTenantId] });
  }
  void qc.invalidateQueries({ queryKey: queryKeys.propertyTenants });
  invalidateDashboard(qc, propertyId);
}

export function invalidateTenants(
  qc: QueryClient,
  propertyId?: string | null,
  ctx?: InvalidateContext,
) {
  void qc.invalidateQueries({ queryKey: queryKeys.propertyTenants });
  void qc.invalidateQueries({ queryKey: queryKeys.property });
  void qc.invalidateQueries({ queryKey: queryKeys.tenantAllDues });
  if (propertyId && ctx?.tenantId) {
    void qc.invalidateQueries({ queryKey: ["property", propertyId, "tenants", ctx.tenantId] });
  }
  invalidateDashboard(qc, propertyId);
}

export function invalidateOccupancy(qc: QueryClient, propertyId?: string | null) {
  void qc.invalidateQueries({ queryKey: ["rooms"] });
  void qc.invalidateQueries({ queryKey: ["property-structure"] });
  void qc.invalidateQueries({ queryKey: queryKeys.property });
  void qc.invalidateQueries({ queryKey: queryKeys.propertyTenants });
  invalidateDashboard(qc, propertyId);
}

export function invalidateKyc(qc: QueryClient, propertyId?: string | null) {
  void qc.invalidateQueries({ queryKey: queryKeys.creditBalance });
  void qc.invalidateQueries({ queryKey: queryKeys.creditPacks });
  void qc.invalidateQueries({ queryKey: queryKeys.kycApplications });
  void qc.invalidateQueries({ queryKey: queryKeys.kycApplicationsCamel });
  void qc.invalidateQueries({ queryKey: queryKeys.rentalAgreements });
  void qc.invalidateQueries({ queryKey: queryKeys.propertyTenants });
  invalidateDashboard(qc, propertyId);
}

export function invalidateNotices(qc: QueryClient, propertyId?: string | null) {
  void qc.invalidateQueries({ queryKey: queryKeys.propertyNotices });
  void qc.invalidateQueries({ queryKey: ["notices"] });
  invalidateDashboard(qc, propertyId);
}
