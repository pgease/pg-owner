import { describe, expect, it } from "vitest";
import { formatKycChip, formatPlanBedChip, formatRentAgreementChip } from "../headerChips";

describe("formatPlanBedChip", () => {
  it("states the plan size and beds in use when the PG is over the plan", () => {
    expect(
      formatPlanBedChip({ planState: "active", planBeds: 1, bedsInUse: 21 }),
    ).toBe("Plan: 1 bed · 21 in use – Add beds");
  });

  it("uses the plural and omits Add beds when usage is within the plan", () => {
    expect(
      formatPlanBedChip({ planState: "active", planBeds: 50, bedsInUse: 21 }),
    ).toBe("Plan: 50 beds · 21 in use");
    expect(
      formatPlanBedChip({ planState: "active", planBeds: 21, bedsInUse: 21 }),
    ).toBe("Plan: 21 beds · 21 in use");
  });

  it("keeps trial, expired, and loading states short", () => {
    expect(formatPlanBedChip({ isLoading: true, planBeds: 1, bedsInUse: 21 })).toBe("Plan");
    expect(formatPlanBedChip({ planState: "expired", planBeds: 1, bedsInUse: 21 })).toBe("Plan expired · Renew");
    expect(formatPlanBedChip({ planState: "trial", planBeds: 1, bedsInUse: 21, daysLeft: 6 })).toBe("Trial · 6d left");
    expect(formatPlanBedChip({ planState: "none", planBeds: 0, bedsInUse: 0 })).toBe("Plan required");
  });
});

describe("formatKycChip", () => {
  it("keeps the KYC credit label and prompts a top up when low or empty", () => {
    expect(formatKycChip(4, true)).toBe("KYC: 4 · Top up");
    expect(formatKycChip(12, false)).toBe("KYC: 12");
    expect(formatKycChip(0, false)).toBe("KYC: 0 · Top up");
    expect(formatKycChip(undefined, false)).toBe("KYC: —");
  });
});

describe("formatRentAgreementChip", () => {
  it("names the credit Rent Agreement instead of KYC+Agr", () => {
    expect(formatRentAgreementChip(4, true)).toBe("Rent Agreement: 4 · Top up");
    expect(formatRentAgreementChip(12, false)).toBe("Rent Agreement: 12");
    expect(formatRentAgreementChip(0, false)).toBe("Rent Agreement: 0 · Top up");
    expect(formatRentAgreementChip(undefined, false)).toBe("Rent Agreement: —");
  });
});
