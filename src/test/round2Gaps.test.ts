import { describe, expect, it } from "vitest";
import { getDesktopSidebarNav } from "@/config/ownerNav";
import { getPendingRetryIds } from "@/components/owner-ui/BulkPickerSheet";
import { getPendingReminderItems, getRentReminderText } from "@/pages/sections/MoneyDuesTab";

describe("Round 2 owner redesign gaps", () => {
  it("builds desktop sidebar from single ownerNav config with aligned permission keys", () => {
    const groups = getDesktopSidebarNav();
    expect(groups.map((g) => g.title)).toEqual(["Home", "Money", "People", "Property", "More"]);

    const property = groups.find((g) => g.title === "Property");
    const children = property?.children ?? [];
    expect(children.find((c) => c.title === "Room")?.permissionKey).toBe("room_view");
    expect(children.find((c) => c.title === "Listing")?.permissionKey).toBe("room_view");
    expect(children.find((c) => c.title === "Complaint")?.permissionKey).toBe("complaint_view_all");
    expect(children.find((c) => c.title === "Food")?.permissionKey).toBe("food_view_edit");
  });

  it("BulkPickerSheet retry skips already-succeeded roomTenantIds", () => {
    const pending = getPendingRetryIds(["rt1", "rt2", "rt3"], {
      rt1: { status: "ok" },
      rt2: { status: "failed", error: "Timeout" },
    });
    expect(pending).toEqual(["rt2", "rt3"]);
  });

  it("getRentReminderText formats preview with tenant, PG, room, and amount", () => {
    const text = getRentReminderText({
      tenantName: "Aarav",
      pgName: "Sunrise PG",
      amount: 8500,
      dueDate: "2026-12-05",
      room: "101",
    });
    expect(text).toContain("Aarav");
    expect(text).toContain("Sunrise PG");
    expect(text).toContain("Room 101");
    expect(text).toContain("8,500");
  });

  it("getPendingReminderItems skips already-sent keys on bulk remind retry", () => {
    const items = [{ key: "rt1::2026-12-05" }, { key: "rt2::2026-12-05" }];
    const pending = getPendingReminderItems(items, new Set(["rt1::2026-12-05"]));
    expect(pending).toEqual([{ key: "rt2::2026-12-05" }]);
  });
});
