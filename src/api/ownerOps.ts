import { authStorage, httpRequest } from "@/api/http";

const BASE = "/property-owners";

function withStaffParam(path: string): string {
  if (!authStorage.isStaff()) return path;
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}userType=staff`;
}

export interface OpsRecord {
  id: string;
  kind?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export async function listOps(propertyId: string, kind: string) {
  const data = await httpRequest<{ items: OpsRecord[] }>(
    withStaffParam(`${BASE}/properties/${propertyId}/ops/${kind}`),
    { auth: true },
  );
  return data?.items || [];
}

export async function createOps(propertyId: string, kind: string, payload: Record<string, unknown>) {
  return httpRequest<OpsRecord>(withStaffParam(`${BASE}/properties/${propertyId}/ops/${kind}`), {
    method: "POST",
    auth: true,
    body: payload,
  });
}

export async function updateOps(propertyId: string, kind: string, id: string, payload: Record<string, unknown>) {
  return httpRequest<OpsRecord>(withStaffParam(`${BASE}/properties/${propertyId}/ops/${kind}/${id}`), {
    method: "PUT",
    auth: true,
    body: payload,
  });
}

export async function deleteOps(propertyId: string, kind: string, id: string) {
  return httpRequest<{ success: boolean }>(withStaffParam(`${BASE}/properties/${propertyId}/ops/${kind}/${id}`), {
    method: "DELETE",
    auth: true,
  });
}

export async function importOps(propertyId: string, kind: string, items: Record<string, unknown>[]) {
  return httpRequest<{ imported: number }>(withStaffParam(`${BASE}/properties/${propertyId}/ops/${kind}/import`), {
    method: "POST",
    auth: true,
    body: { items },
  });
}

export interface PropertyFinanceSummary {
  propertyId: string;
  month: number;
  year: number;
  periodType: "monthly" | "yearly";
  collected: number;
  pending: number;
  pendingAmount: number;
  securityDepositHeld: number;
  expenseTotal: number;
  net: number;
}

export async function getPropertyFinanceSummary(
  propertyId: string,
  month: number,
  year: number,
  periodType: "monthly" | "yearly" = "monthly",
) {
  return httpRequest<PropertyFinanceSummary>(
    withStaffParam(`${BASE}/properties/${propertyId}/finance-summary?month=${month}&year=${year}&periodType=${periodType}`),
    { auth: true },
  );
}
