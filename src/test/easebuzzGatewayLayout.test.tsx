import { describe, it, expect, vi, beforeEach } from "vitest";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { EasebuzzGatewayCard } from "@/components/property/EasebuzzGatewayCard";

const api = vi.hoisted(() => ({
  getPaymentSettings: vi.fn(),
  refreshEasebuzzKycLink: vi.fn(),
}));

vi.mock("@capacitor/browser", () => ({
  Browser: { open: vi.fn() },
}));

vi.mock("@/context/AppContext", () => ({
  useApp: () => ({
    selectedPgId: "pg-1",
    properties: [{ id: "pg-1", name: "Shivam 6 pg" }],
  }),
}));

vi.mock("@/hooks/useSubscriptionAccess", () => ({
  useSubscriptionAccess: () => ({ currentPlan: "PRO" }),
}));

vi.mock("@/api/propertyOwner", () => ({
  getPaymentSettings: api.getPaymentSettings,
  refreshEasebuzzKycLink: api.refreshEasebuzzKycLink,
  lookupIfsc: vi.fn(),
  initiateEasebuzzOnboarding: vi.fn(),
  verifyEasebuzzKycOtp: vi.fn(),
  resendEasebuzzKycOtp: vi.fn(),
  syncEasebuzzStatus: vi.fn(),
  resetEasebuzzSubmerchant: vi.fn(),
  getEasebuzzTestPaymentLink: vi.fn(),
  toggleEasebuzzOnline: vi.fn(),
}));

function renderCard() {
  return render(
    <MemoryRouter>
      <EasebuzzGatewayCard />
    </MemoryRouter>,
  );
}

describe("Easebuzz gateway layout", () => {
  beforeEach(() => {
    api.getPaymentSettings.mockReset();
    api.refreshEasebuzzKycLink.mockReset();
    api.refreshEasebuzzKycLink.mockResolvedValue({
      success: true,
      status: "KYC_PENDING",
      submerchantId: "S308650PWHG",
    });
  });

  it("keeps the KYC stepper on one rail and stacks detail rows", async () => {
    api.getPaymentSettings.mockResolvedValue({
      paymentMode: "MANUAL",
      upiId: null,
      kycStatus: "pending",
      isProPlan: true,
      submerchant: {
        id: "sub-1",
        submerchantId: "S308650PWHG",
        status: "KYC_PENDING",
        bankLast4: "8859",
        bankName: "Bank of Baroda",
        onlinePaymentsEnabled: false,
        easebuzzStatus: "BLOCKED",
        easebuzzStatusMessage: "Sub-Merchant is blocked.",
      },
    });

    renderCard();

    const stepper = await screen.findByRole("list", { name: "Easebuzz setup progress" });
    expect(stepper).toHaveClass("grid", "grid-cols-3");

    const steps = within(stepper).getAllByRole("listitem");
    expect(steps).toHaveLength(3);
    expect(steps[0]).toHaveTextContent("Profile &");
    expect(steps[0]).toHaveTextContent("Bank Registered");
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps[1]).toHaveTextContent("Complete KYC");
    expect(steps[1]).toHaveTextContent("on Easebuzz");
    expect(steps[2]).toHaveTextContent("Live &");
    expect(steps[2]).toHaveTextContent("Approved");
    for (const step of steps) {
      expect(step).toHaveClass("flex-col", "items-center");
    }

    const statusLabel = screen.getByText("Easebuzz Live Status");
    const statusRow = statusLabel.parentElement?.parentElement;
    expect(statusRow).toHaveClass("flex", "items-center", "justify-between");
    expect(statusRow).not.toHaveClass("flex-wrap");
    const checkStatus = screen.getByRole("button", { name: "Check Status" });
    expect(statusRow).toContainElement(checkStatus);
    expect(checkStatus.parentElement).toHaveClass("shrink-0");

    expect(screen.getByText("S308650PWHG")).toBeInTheDocument();
    expect(screen.getByText("•••• 8859 (Bank of Baroda)")).toBeInTheDocument();
    expect(screen.getByText("BLOCKED")).toBeInTheDocument();
    expect(screen.getByText("Sub-Merchant is blocked.")).toBeInTheDocument();

    const idLabel = screen.getByText("Sub-Merchant ID");
    expect(idLabel.parentElement).toHaveClass("min-w-0", "flex-1");
    expect(screen.getByRole("button", { name: "Copy Sub-Merchant ID" })).toBeInTheDocument();
  });

  it("uses the same aligned stepper before onboarding", async () => {
    api.getPaymentSettings.mockResolvedValue({
      paymentMode: "MANUAL",
      upiId: null,
      kycStatus: "not_submitted",
      submerchant: null,
    });

    renderCard();

    const stepper = await screen.findByRole("list", { name: "Easebuzz setup progress" });
    const steps = within(stepper).getAllByRole("listitem");
    expect(steps).toHaveLength(3);
    expect(steps[0]).toHaveAttribute("aria-current", "step");
    expect(steps[0]).toHaveTextContent("Business &");
    expect(steps[0]).toHaveTextContent("Bank Details");
    expect(steps[1]).toHaveTextContent("Aadhaar");
    expect(steps[2]).toHaveTextContent("Approved");
    expect(screen.queryByRole("button", { name: "Check Status" })).not.toBeInTheDocument();
  });
});
