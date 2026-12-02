import { describe, it, expect } from "vitest";
import { filterGlobalSearchResults } from "@/components/owner-ui/GlobalSearch";
import { OWNER_NAV_ITEMS } from "@/config/ownerNav";

const sampleTenants = [
  { id: "t1", name: "Rohan Verma", phone: "9876543210", roomNumber: "102" },
  { id: "t2", name: "Ananya Roy", phone: "9123456789", roomNumber: "204" },
];

describe("GlobalSearch (Phase 4)", () => {
  it("returns empty for queries shorter than 2 chars", () => {
    const res = filterGlobalSearchResults({
      query: "r",
      navItems: OWNER_NAV_ITEMS,
      tenants: sampleTenants,
      rooms: [],
      complaints: [],
      staff: [],
      can: () => true,
      isOwner: true,
    });
    expect(res).toEqual([]);
  });

  it("finds tenant by partial name and by last 4 phone digits", () => {
    const byName = filterGlobalSearchResults({
      query: "rohan",
      navItems: OWNER_NAV_ITEMS,
      tenants: sampleTenants,
      rooms: [],
      complaints: [],
      staff: [],
      can: () => true,
      isOwner: true,
    });
    expect(byName.some((r) => r.group === "Tenants" && r.title === "Rohan Verma")).toBe(true);

    const byPhone = filterGlobalSearchResults({
      query: "3210",
      navItems: OWNER_NAV_ITEMS,
      tenants: sampleTenants,
      rooms: [],
      complaints: [],
      staff: [],
      can: () => true,
      isOwner: true,
    });
    expect(byPhone.some((r) => r.group === "Tenants" && r.title === "Rohan Verma")).toBe(true);
  });

  it("respects staff permissions and hides owner-only items", () => {
    const res = filterGlobalSearchResults({
      query: "bank",
      navItems: OWNER_NAV_ITEMS,
      tenants: [],
      rooms: [],
      complaints: [],
      staff: [],
      can: () => true,
      isOwner: false,
    });
    expect(res.some((r) => r.id === "nav:money-bank")).toBe(false);
  });
});
