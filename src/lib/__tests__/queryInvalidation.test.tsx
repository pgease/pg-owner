import React from "react";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { usePostManualRentMutation } from "@/hooks/usePropertyOwnerQueries";
import * as api from "@/api/propertyOwner";

describe("R7-29: Mark Paid live invalidation & optimistic update", () => {
  it("optimistically removes paid tenant from Dues list and invalidates reminders + dashboard counters", async () => {
    const spyPost = vi.spyOn(api, "postManualRentCollection").mockResolvedValue({ success: true } as any);
    let dashboardCalls = 0;
    let reminderCalls = 0;

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    function Harness() {
      const dues = useQuery({
        queryKey: ["rent-collection-dashboard", "prop-1", 12, 2026],
        queryFn: async () => {
          dashboardCalls += 1;
          return {
            totalCollected: dashboardCalls > 1 ? 4000 : 0,
            totalOutstanding: dashboardCalls > 1 ? 0 : 4000,
            unpaidTenants:
              dashboardCalls > 1
                ? []
                : [{ roomTenantId: "rt-1", tenantId: "t-1", tenantName: "QA TEST Tenant", amountOutstanding: 4000 }],
          };
        },
      });
      const reminders = useQuery({
        queryKey: ["rent-reminder-eligibility", "prop-1"],
        queryFn: async () => {
          reminderCalls += 1;
          return { candidates: reminderCalls > 1 ? [] : [{ roomTenantId: "rt-1" }] };
        },
      });
      const finance = useQuery({
        queryKey: ["propertyFinanceSummary", "prop-1"],
        queryFn: async () => ({ collected: dashboardCalls > 1 ? 4000 : 0 }),
      });

      const mut = usePostManualRentMutation("prop-1");

      return (
        <div>
          <span data-testid="unpaid-count">{dues.data?.unpaidTenants.length ?? 0}</span>
          <span data-testid="collected">{finance.data?.collected ?? 0}</span>
          <span data-testid="reminders">{reminders.data?.candidates.length ?? 0}</span>
          <button
            type="button"
            onClick={() =>
              mut.mutate({
                roomTenantId: "rt-1",
                tenantId: "t-1",
                amountPaid: 4000,
                paymentMethod: "CASH",
              } as any)
            }
          >
            Mark Paid
          </button>
        </div>
      );
    }

    render(
      <QueryClientProvider client={qc}>
        <Harness />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("unpaid-count").textContent).toBe("1"));
    expect(screen.getByTestId("reminders").textContent).toBe("1");

    fireEvent.click(screen.getByRole("button", { name: "Mark Paid" }));

    await waitFor(() => {
      expect(screen.getByTestId("unpaid-count").textContent).toBe("0");
      expect(screen.getByTestId("reminders").textContent).toBe("0");
      expect(screen.getByTestId("collected").textContent).toBe("4000");
    });
    expect(spyPost).toHaveBeenCalledTimes(1);
    spyPost.mockRestore();
  });
});
