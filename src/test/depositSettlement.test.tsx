import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { resolveTenantSecurityDeposit } from "@/lib/depositSettlement";
import { CheckoutInventoryCheckModal } from "@/components/inventory/CheckoutInventoryCheckModal";

vi.mock("@/api/inventoryApi", () => ({
  getCheckoutInventoryCheck: vi.fn(async () => ({ lines: [] })),
}));

describe("resolveTenantSecurityDeposit & CheckoutInventoryCheckModal (R2-05)", () => {
  it("returns 0 when securityDeposit is undefined, null, empty, or 0 — never 10000", () => {
    expect(resolveTenantSecurityDeposit(null)).toBe(0);
    expect(resolveTenantSecurityDeposit({})).toBe(0);
    expect(resolveTenantSecurityDeposit({ securityDeposit: undefined })).toBe(0);
    expect(resolveTenantSecurityDeposit({ securityDeposit: null })).toBe(0);
    expect(resolveTenantSecurityDeposit({ securityDeposit: 0 })).toBe(0);
    expect(resolveTenantSecurityDeposit({ securityDeposit: "" })).toBe(0);
  });

  it("extracts real numeric deposit from securityDeposit or roomTenant", () => {
    expect(resolveTenantSecurityDeposit({ securityDeposit: 7500 })).toBe(7500);
    expect(
      resolveTenantSecurityDeposit({ roomTenant: { securityDeposit: "6000" } }),
    ).toBe(6000);
  });

  it("displays ₹0 and No deposit recorded when deposit is 0", async () => {
    render(
      <CheckoutInventoryCheckModal
        open={true}
        onOpenChange={() => {}}
        pgId="pg-1"
        tenant={{
          id: "t-1",
          name: "Test Tenant",
          roomNumber: "101",
          bedNumber: "A",
          securityDeposit: resolveTenantSecurityDeposit({}),
          pendingRentDues: 0,
        }}
        onConfirmCheckout={async () => {}}
      />,
    );
    const nextBtn = await screen.findByRole("button", {
      name: /Proceed to Settlement|Continue|Next/i,
    });
    fireEvent.click(nextBtn);
    await waitFor(() => {
      expect(screen.getByText(/No deposit recorded/i)).toBeTruthy();
      expect(screen.getByText(/\+ ₹0/)).toBeTruthy();
    });
  });
});
