import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { MobileTenantsV2 } from "@/mobile/pages/MobileTenantsV2";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigate };
});

vi.mock("@/context/AppContext", () => ({
  useApp: () => ({ selectedPgId: "pg-1", properties: [{ id: "pg-1", name: "Shivam PG" }] }),
}));

vi.mock("@/mobile/hooks/useNetworkStatus", () => ({
  useNetworkStatus: () => ({ isOffline: false, lastUpdated: "5:15 pm" }),
}));

vi.mock("@/mobile/components/ui/MobileHeaders", () => ({
  MobileAppHeader: ({ title, subtitle }: { title?: string; subtitle?: string }) => (
    <header>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  ),
}));

vi.mock("@/mobile/hooks/usePropertySummary", () => ({
  usePropertySummary: () => ({
    summary: { totalTenants: 2, kycPendingTenants: 1, onNoticeTenants: 1 },
    tenants: [
      {
        id: "t1",
        name: "QA TEST",
        phone: "9876543210",
        roomNumber: "G003",
        bedNumber: "2",
        monthlyRent: 4200,
        rentStatus: "overdue",
        dueAmount: 50005000,
        agreementStatus: "none",
        kycVerified: false,
        isOnNotice: true,
      },
      {
        id: "t2",
        name: "No Phone",
        roomNumber: "G004",
        bedNumber: "1",
        monthlyRent: 100,
        rentStatus: "paid",
        dueAmount: 0,
        agreementStatus: "signed",
        kycVerified: true,
      },
    ],
    isLoading: false,
    tenantsError: false,
    refetchAll: vi.fn(),
    refetchTenants: vi.fn(),
  }),
  isTenantKycVerified: (t: { kycVerified?: boolean }) => Boolean(t.kycVerified),
  isTenantOnNotice: (t: { isOnNotice?: boolean }) => Boolean(t.isOnNotice),
}));

describe("MobileTenantsV2 tenant cards (R5-10)", () => {
  beforeEach(() => {
    navigate.mockClear();
  });

  it("keeps status chips on one nowrap line and adds call and WhatsApp links", () => {
    render(
      <MemoryRouter>
        <MobileTenantsV2 />
      </MemoryRouter>,
    );

    const badges = screen.getByTestId("tenant-badges-t1");
    expect(badges.className).toContain("flex-nowrap");
    expect(badges.className).not.toContain("flex-wrap");
    expect(badges).toHaveTextContent("Overdue ₹5,00,05,000");
    expect(badges).toHaveTextContent("No agreement");
    expect(badges).toHaveTextContent("KYC");
    expect(badges).toHaveTextContent("On Notice");

    const call = screen.getByRole("link", { name: "Call QA TEST" });
    const whatsapp = screen.getByRole("link", { name: "WhatsApp QA TEST" });
    expect(call).toHaveAttribute("href", "tel:+919876543210");
    expect(whatsapp).toHaveAttribute("href", "https://wa.me/919876543210");

    fireEvent.click(screen.getByRole("link", { name: /Room G003/ }));
    expect(navigate).toHaveBeenCalledWith("/tenants/t1");

    expect(screen.getByRole("button", { name: "Call No Phone" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "WhatsApp No Phone" })).toBeDisabled();

    const fab = screen.getByRole("button", { name: "Add Tenant" });
    expect(fab.className).toContain("right-[calc(1rem+3rem+0.75rem)]");
    expect(fab.className).not.toMatch(/(?:^|\s)right-4(?:\s|$)/);
  });
});
