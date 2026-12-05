import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { useUpdateComplaintStatus, normalizeComplaintStatus } from "../usePropertyOwnerQueries";
import * as propertyOwnerApi from "@/api/propertyOwner";

vi.mock("@/api/propertyOwner", async () => {
  const actual = await vi.importActual<typeof import("@/api/propertyOwner")>("@/api/propertyOwner");
  return {
    ...actual,
    updateComplaintStatus: vi.fn(),
  };
});

describe("useUpdateComplaintStatus (Start button bug)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes status variants to canonical in_progress / open / resolved", () => {
    expect(normalizeComplaintStatus("IN_PROGRESS")).toBe("in_progress");
    expect(normalizeComplaintStatus("in-progress")).toBe("in_progress");
    expect(normalizeComplaintStatus("In Progress")).toBe("in_progress");
    expect(normalizeComplaintStatus("RESOLVED")).toBe("resolved");
    expect(normalizeComplaintStatus("open")).toBe("open");
  });

  it("updates only the targeted complaint C to in_progress across caches immediately", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const propertyId = "pg-1";
    const initialList = [
      { id: "c-a", status: "open", subject: "Fan" },
      { id: "c-b", status: "open", subject: "Water" },
      { id: "c-c", status: "open", subject: "WiFi" },
    ];
    qc.setQueryData(["property", propertyId, "complaints", "all"], initialList);

    (propertyOwnerApi.updateComplaintStatus as any).mockResolvedValueOnce({
      id: "c-c",
      status: "IN_PROGRESS",
    });

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useUpdateComplaintStatus(propertyId), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        complaintId: "c-c",
        payload: { status: "in_progress" },
      });
    });

    const updated = qc.getQueryData<any[]>(["property", propertyId, "complaints", "all"])!;
    expect(updated.find((c) => c.id === "c-a")?.status).toBe("open");
    expect(updated.find((c) => c.id === "c-b")?.status).toBe("open");
    expect(updated.find((c) => c.id === "c-c")?.status).toBe("in_progress");
  });

  it("rolls back optimistic update when API fails", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const propertyId = "pg-1";
    qc.setQueryData(["property", propertyId, "complaints", "all"], [
      { id: "c-c", status: "open", subject: "WiFi" },
    ]);

    (propertyOwnerApi.updateComplaintStatus as any).mockRejectedValueOnce(new Error("Network error"));

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useUpdateComplaintStatus(propertyId), { wrapper });

    await expect(
      act(async () => {
        await result.current.mutateAsync({
          complaintId: "c-c",
          payload: { status: "in_progress" },
        });
      }),
    ).rejects.toThrow("Network error");

    const rolledBack = qc.getQueryData<any[]>(["property", propertyId, "complaints", "all"])!;
    expect(rolledBack[0].status).toBe("open");
  });
});
