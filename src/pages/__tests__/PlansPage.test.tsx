import { act, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import Plans from "@/pages/Plans";

const access = {
  isTrial: false,
  planRequired: false,
  isExpired: false,
  planDisplayName: "PG Ease Pro",
  trialDaysRemaining: 4,
};

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock("@/components/property/EasebuzzGatewayCard", () => ({
  EasebuzzGatewayCard: () => <div>Gateway</div>,
}));

vi.mock("@/context/AppContext", () => ({
  useApp: () => ({
    selectedPgId: "pg-6",
    properties: [
      { id: "pg-c", name: "Demo PG – C Block (Tutorial)" },
      { id: "pg-6", name: "Shivam 6 pg" },
      { id: "pg-b", name: "Sunrise Boys PG" },
    ],
  }),
}));

vi.mock("@/hooks/useSubscriptionAccess", () => ({
  useSubscriptionAccess: () => access,
}));

vi.mock("@/api/propertyOwner", () => ({
  getPaymentSettings: vi.fn(async () => ({
    paymentMode: "MANUAL",
    upiId: "",
    kycStatus: "not_submitted",
    message: "",
  })),
  updatePaymentSettings: vi.fn(),
  getPlanAutopayStatus: vi.fn(async () => ({ hasAutopay: false, mandate: null })),
  cancelPlanAutopay: vi.fn(),
}));

vi.mock("@/hooks/usePropertyOwnerQueries", () => ({
  usePlansList: () => ({
    data: {
      gstPercent: 18,
      plans: [
        {
          id: "pro",
          name: "PG Ease Plan",
          displayName: "PG Ease Plan",
          description: "Complete PG management system with rent collection, tenant KYC, and automated reminders.",
          features: ["Rent collection"],
          pricing: {
            monthly: { pricePerBed: 29, strikePerBed: 49 },
            yearly: { pricePerBed: 290 },
          },
        },
      ],
    },
  }),
  useCurrentPlan: () => ({
    data: {
      maxBeds: 1,
      daysRemaining: 21,
      expiresAt: "2027-01-02T00:00:00.000Z",
      subscription: {
        subscriptionStartDate: "2026-12-03T00:00:00.000Z",
        subscriptionEndDate: "2027-01-02T00:00:00.000Z",
      },
      latestInvoice: {
        invoiceNumber: "INV-36676969",
        invoiceUrl: "https://example.com/inv.pdf",
      },
      invoices: [
        {
          id: "inv-1",
          invoiceNumber: "INV-36676969",
          invoiceUrl: "https://example.com/inv.pdf",
          planName: "PG Ease Plan",
          maxBeds: 1,
          subtotal: 29,
          gstAmount: 5.22,
          amount: 34.22,
          status: "paid",
          createdAt: "2026-12-03T00:00:00.000Z",
        },
      ],
    },
    refetch: vi.fn(),
  }),
  useAllRoomsAndCounts: () => ({ data: [{ totalBeds: 1 }], isFetching: false }),
  useCreatePlanCheckoutOrderMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useVerifyPlanPaymentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function renderPlans() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Plans />
    </QueryClientProvider>,
  );
}

async function flushEffects() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("Plans page (R5-06)", () => {
  it("shows the plan for the PG already selected in the header and hides the PG grid", async () => {
    access.isTrial = false;
    access.planRequired = false;
    access.isExpired = false;

    renderPlans();
    await flushEffects();

    expect(screen.getByRole("heading", { name: "Plan for Shivam 6 pg" })).toBeInTheDocument();
    expect(screen.queryByText(/select pg to manage plan/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/viewing:/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sunrise Boys PG" })).not.toBeInTheDocument();
    expect(screen.queryByText("Demo PG – C Block (Tutorial)")).not.toBeInTheDocument();
    expect(screen.getByText("PG Ease Pro is active")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Download GST Invoice \(INV-36676969\)/ })).toHaveAttribute(
      "href",
      "https://example.com/inv.pdf",
    );
    expect(screen.getByText("21")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "PG Ease Plan" })).toBeInTheDocument();
  });

  it("keeps the selected PG title when the plan is missing", async () => {
    access.planRequired = true;
    access.isExpired = false;
    access.isTrial = false;

    renderPlans();
    await flushEffects();

    expect(screen.getByRole("heading", { name: "Plan for Shivam 6 pg" })).toBeInTheDocument();
    expect(screen.getByText(/No active plan/i)).toBeInTheDocument();
    expect(screen.queryByText(/select pg to manage plan/i)).not.toBeInTheDocument();
  });
});
