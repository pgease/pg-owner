import { describe, it, expect, vi, beforeEach } from "vitest";
import { syncPropertyExpenses } from "../Expenses";

describe("syncPropertyExpenses (remote non-empty + local non-empty)", () => {
  const storage: Record<string, string> = {};

  beforeEach(() => {
    for (const k of Object.keys(storage)) delete storage[k];
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => storage[k] ?? null,
      setItem: (k: string, v: string) => {
        storage[k] = String(v);
      },
      removeItem: (k: string) => {
        delete storage[k];
      },
    });
  });

  it("uploads local expenses even when remote already has items, and clears localStorage only after re-list confirms", async () => {
    const propertyId = "pg-1";
    const localItems = [
      {
        id: "loc-1",
        propertyId,
        amount: 450,
        category: "MAINTENANCE",
        description: "Plumber visit",
        expenseDate: "2026-12-01",
      },
    ];
    localStorage.setItem("pgease_local_expenses_v1", JSON.stringify(localItems));

    const remoteInitial = [
      {
        id: "rem-1",
        amount: 12000,
        category: "SALARY",
        description: "Warden salary",
        expenseDate: "2026-12-01",
      },
    ];
    const remoteAfterImport = [
      ...remoteInitial,
      {
        id: "rem-2",
        amount: 450,
        category: "MAINTENANCE",
        description: "Plumber visit",
        expenseDate: "2026-12-01",
      },
    ];

    const listOps = vi
      .fn()
      .mockResolvedValueOnce(remoteInitial)
      .mockResolvedValueOnce(remoteAfterImport);
    const importOps = vi.fn().mockResolvedValue({ imported: 1 });

    const synced = await syncPropertyExpenses(propertyId, { listOps, importOps });

    expect(importOps).toHaveBeenCalledTimes(1);
    expect(importOps).toHaveBeenCalledWith(propertyId, "expense", localItems);
    expect(listOps).toHaveBeenCalledTimes(2);
    expect(synced).toHaveLength(2);
    expect(localStorage.getItem("pgease_local_expenses_v1")).toBeNull();
  });

  it("keeps localStorage intact if importOps fails", async () => {
    const propertyId = "pg-1";
    localStorage.setItem(
      "pgease_local_expenses_v1",
      JSON.stringify([
        {
          id: "loc-1",
          propertyId,
          amount: 450,
          category: "MAINTENANCE",
          description: "Plumber visit",
          expenseDate: "2026-12-01",
        },
      ]),
    );

    const listOps = vi.fn().mockResolvedValueOnce([{ id: "rem-1", amount: 100, description: "Existing", expenseDate: "2026-12-01" }]);
    const importOps = vi.fn().mockRejectedValueOnce(new Error("Network down"));

    await expect(syncPropertyExpenses(propertyId, { listOps, importOps })).rejects.toThrow("Network down");
    expect(localStorage.getItem("pgease_local_expenses_v1")).not.toBeNull();
  });
});
