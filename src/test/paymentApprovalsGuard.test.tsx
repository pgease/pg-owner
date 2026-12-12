import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PaymentApprovalsPage from "@/pages/payments/PaymentApprovalsPage";
import { NAV_REGISTRY } from "@/mobile/navRegistry";
import { NAV_ITEMS } from "@/lib/ownerNav";

const mockPermState = {
  isOwner: false,
  permissions: [] as string[],
};

vi.mock("@/context/PermissionContext", () => ({
  usePermissions: () => ({
    role: mockPermState.isOwner ? "owner" : "staff",
    staffId: mockPermState.isOwner ? null : "staff-1",
    pgId: "pg-1",
    isOwner: mockPermState.isOwner,
    permissions: mockPermState.permissions,
    userId: "user-1",
    can: (perm: string) =>
      mockPermState.isOwner || mockPermState.permissions.includes(perm),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/context/AppContext", () => ({
  useApp: () => ({
    selectedPgId: "pg-1",
    properties: [{ id: "pg-1", name: "Test PG" }],
  }),
}));

vi.mock("@/api/propertyOwner", () => ({
  getPaymentVerifications: vi.fn(async () => ({
    data: [],
    total: 0,
    counts: { pending: 0, approved: 0, rejected: 0 },
  })),
}));

vi.mock("@/hooks/useReviewPayment", () => ({
  useReviewPayment: () => ({
    isBusy: false,
    processingId: null,
    approve: vi.fn(),
    reject: vi.fn(),
    isApproving: false,
    isRejecting: false,
    approveConfirmTarget: null,
    setApproveConfirmTarget: vi.fn(),
    rejectTarget: null,
    setRejectTarget: vi.fn(),
    rejectionReason: "",
    setRejectionReason: vi.fn(),
  }),
}));

vi.mock("@/mobile/hooks/useNetworkStatus", () => ({
  useNetworkStatus: () => ({ isOffline: false, lastUpdated: Date.now() }),
}));

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PaymentApprovalsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PaymentApprovalsPage RBAC guard (R2-04)", () => {
  beforeEach(() => {
    mockPermState.isOwner = false;
    mockPermState.permissions = [];
  });

  it("renders the no-access state for staff without account_view_dues", () => {
    renderPage();
    expect(
      screen.getByText("You don't have permission to access this page"),
    ).toBeTruthy();
    expect(screen.queryByText("Payment Approvals")).toBeNull();
  });

  it("renders Payment Approvals when user is owner or staff has account_view_dues", () => {
    mockPermState.isOwner = true;
    renderPage();
    expect(screen.getByText("Payment Approvals")).toBeTruthy();
  });

  it("gates Payment Approvals navigation items with account_view_dues", () => {
    const rentNavItem = NAV_ITEMS.find((i) => i.url === "/rent-payments");
    const approvalsChild = rentNavItem?.children?.find(
      (c) => c.url === "/payment-approvals",
    );
    expect(approvalsChild?.permissionKey).toBe("account_view_dues");

    const regItem = NAV_REGISTRY.find((i) => i.route === "/payment-approvals");
    expect(regItem?.gating?.permission).toBe("account_view_dues");
  });
});
