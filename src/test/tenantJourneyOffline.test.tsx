import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import TenantJourneyPage from "@/pages/tenants/TenantJourneyPage";

const network = vi.hoisted(() => ({ isOffline: false, lastUpdated: "3:15 PM" }));

vi.mock("@/mobile/hooks/useNetworkStatus", () => ({
  useNetworkStatus: () => ({
    isOnline: !network.isOffline,
    isOffline: network.isOffline,
    lastUpdated: network.lastUpdated,
  }),
}));

vi.mock("@/context/PermissionContext", () => ({
  usePermissions: () => ({
    isOwner: true,
    can: () => true,
  }),
}));

vi.mock("@/context/AppContext", () => ({
  useApp: () => ({ selectedPgId: "pg-1" }),
}));

vi.mock("@/hooks/usePropertyOwnerQueries", () => ({
  useTenantTimeline: () => ({
    data: {
      pages: [
        {
          summary: {
            tenantName: "SShivam",
            status: "active",
            room: "G004",
            bed: 2,
            propertyName: "Shivam 6 pg",
            since: "2026-09-01",
            durationLabel: "3 months",
            paidSoFar: 630,
            paymentsCount: 3,
            complaintsCount: 5,
          },
          counts: { all: 1, money: 0, stay: 0, complaints: 1 },
          items: [
            {
              id: "1",
              type: "complaint.resolved",
              group: "complaints",
              title: "Resolved: Wifi not available",
              subtitle: "Thik krwa diya hai beta",
              amount: 0,
              amountDirection: null,
              status: null,
              occurredAt: "2026-12-05T07:16:00.000Z",
              refId: "c1",
            },
          ],
          nextCursor: null,
        },
      ],
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    isFetchingNextPage: false,
    isRefetching: false,
    hasNextPage: false,
    fetchNextPage: vi.fn(),
    refetch: vi.fn(),
    error: null,
  }),
}));

function renderJourney() {
  return render(
    <MemoryRouter initialEntries={["/tenants/t1/journey"]}>
      <Routes>
        <Route path="/tenants/:tenantId/journey" element={<TenantJourneyPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Tenant journey offline banner (R5-11)", () => {
  beforeEach(() => {
    network.isOffline = false;
  });

  it("hides the offline banner while the device is online", () => {
    renderJourney();
    expect(screen.getByText(/SShivam's journey/)).toBeTruthy();
    expect(screen.queryByText(/You're offline/)).toBeNull();
  });

  it("shows the offline banner only when the device is offline", () => {
    network.isOffline = true;
    renderJourney();
    expect(screen.getByText(/You're offline — showing last saved data/)).toBeTruthy();
    expect(screen.getByText(/Last updated 3:15 PM/)).toBeTruthy();
  });
});
