import { describe, expect, it } from "vitest";
import {
  indianMobileLinks,
  tenantListAgreementBadge,
  tenantListRentBadge,
  tenantPhoneRaw,
} from "@/mobile/utils/tenantListCard";

describe("indianMobileLinks", () => {
  it("prefixes a 10-digit mobile with 91", () => {
    expect(indianMobileLinks("9876543210")).toEqual({
      tel: "tel:+919876543210",
      whatsapp: "https://wa.me/919876543210",
    });
  });

  it("accepts +91, spaces, and a leading 0 without doubling the country code", () => {
    expect(indianMobileLinks("+91 98765 43210").whatsapp).toBe("https://wa.me/919876543210");
    expect(indianMobileLinks("0919876543210").tel).toBe("tel:+919876543210");
    expect(indianMobileLinks("919876543210").whatsapp).toBe("https://wa.me/919876543210");
  });

  it("returns null links when the number is missing or too short", () => {
    expect(indianMobileLinks("")).toEqual({ tel: null, whatsapp: null });
    expect(indianMobileLinks("12345")).toEqual({ tel: null, whatsapp: null });
    expect(indianMobileLinks(null)).toEqual({ tel: null, whatsapp: null });
  });
});

describe("tenant list badges", () => {
  it("keeps overdue amount, agreement, and KYC labels short enough for one line", () => {
    expect(tenantListRentBadge({ rentStatus: "overdue", dueAmount: 50005000 }).label).toBe(
      "Overdue ₹5,00,05,000",
    );
    expect(tenantListRentBadge({ rentStatus: "overdue", dueAmount: 4200 }).tone).toBe("error");
    expect(tenantListAgreementBadge({ agreementStatus: "none" }).label).toBe("No agreement");
    expect(tenantListAgreementBadge({}).label).toBe("No agreement");
    expect(tenantListRentBadge({ rentStatus: "paid" }).label).toBe("Rent paid");
  });
});

describe("tenantPhoneRaw", () => {
  it("reads the first populated phone field", () => {
    expect(tenantPhoneRaw({ phone: "9876543210" })).toBe("9876543210");
    expect(tenantPhoneRaw({ mobileContactNumber: "9988776655" })).toBe("9988776655");
    expect(tenantPhoneRaw({ personalDetails: { mobileNumber: "9123456789" } })).toBe("9123456789");
    expect(tenantPhoneRaw({ phone: "—" })).toBe("");
  });
});
