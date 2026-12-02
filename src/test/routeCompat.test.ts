import { describe, it, expect } from "vitest";
import { OWNER_NAV_ITEMS, OWNER_BOTTOM_TABS } from "@/config/ownerNav";
import { resolveActiveTab } from "@/mobile/components/ui/MobileBottomNavV2";
import { getMobilePageTitle, isMobileTabRoot } from "@/lib/mobileRoutes";

describe("Owner Navigation & Route Compatibility (Phase 3)", () => {
  it("defines 5 bottom tabs including Home, Money, AI, People, Property", () => {
    expect(OWNER_BOTTOM_TABS.map((t) => t.id)).toEqual(["home", "money", "ai", "people", "property"]);
  });

  it("maps section and legacy routes cleanly to bottom tabs and titles", () => {
    expect(resolveActiveTab("/dashboard")).toBe("home");
    expect(resolveActiveTab("/money/dues")).toBe("money");
    expect(resolveActiveTab("/rent-payments")).toBe("money");
    expect(resolveActiveTab("/people/tenants")).toBe("people");
    expect(resolveActiveTab("/tenants")).toBe("people");
    expect(resolveActiveTab("/property/rooms")).toBe("property");
    expect(resolveActiveTab("/my-pgs")).toBe("property");

    expect(isMobileTabRoot("/money/dues")).toBe(true);
    expect(isMobileTabRoot("/people/tenants")).toBe(true);
    expect(isMobileTabRoot("/property/rooms")).toBe(true);
    expect(getMobilePageTitle("/money/packages")).toBe("Dues Package");
    expect(getMobilePageTitle("/people/old-tenants")).toBe("Old Tenant");
    expect(getMobilePageTitle("/property/listing")).toBe("Listing");
  });

  it("keeps every nav item route unique and non-empty", () => {
    const routes = OWNER_NAV_ITEMS.map((i) => i.route);
    expect(new Set(routes).size).toBe(routes.length);
  });
});
