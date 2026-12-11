import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OWNER_DRAWER_GROUPS, filterOwnerDrawerGroups } from "@/lib/ownerDrawerNav";

describe("ownerDrawerNav", () => {
  it("contains unique routes across all three groups and every route matches App.tsx", () => {
    const appSrc = fs.readFileSync(path.resolve(__dirname, "../App.tsx"), "utf8");
    const routeMatches = Array.from(appSrc.matchAll(/<Route[^>]*path=["']([^"']+)["']/g)).map((m) => m[1]);
    const routeSet = new Set(routeMatches);

    const allItems = OWNER_DRAWER_GROUPS.flatMap((g) => g.items);
    const destinations = allItems.map((i) => i.to);

    expect(OWNER_DRAWER_GROUPS).toHaveLength(3);
    expect(new Set(destinations).size).toBe(destinations.length);

    for (const to of destinations) {
      expect(routeSet.has(to), `Missing route in App.tsx: ${to}`).toBe(true);
    }
  });

  it("hides ownerOnly items and respects permissionKey/featureKey for staff", () => {
    const filteredForLimitedStaff = filterOwnerDrawerGroups(OWNER_DRAWER_GROUPS, {
      isOwner: false,
      can: (perm) => perm === "dashboard_access",
      canUseFeature: () => false,
    });

    const tos = filteredForLimitedStaff.flatMap((g) => g.items).map((i) => i.to);
    expect(tos).toContain("/dashboard");
    expect(tos).toContain("/settings");
    expect(tos).toContain("/support");
    expect(tos).not.toContain("/finance");
    expect(tos).not.toContain("/onboarding");
    expect(tos).not.toContain("/team");
    expect(tos).not.toContain("/my-pgs/bank");
    expect(tos).not.toContain("/plans");
    expect(tos).not.toContain("/referrals");
    expect(tos).not.toContain("/activity-logs");
  });

  it("shows all drawer items to an owner with active features", () => {
    const filteredForOwner = filterOwnerDrawerGroups(OWNER_DRAWER_GROUPS, {
      isOwner: true,
      can: () => false,
      canUseFeature: () => true,
    });
    const totalRaw = OWNER_DRAWER_GROUPS.flatMap((g) => g.items).length;
    const totalFiltered = filteredForOwner.flatMap((g) => g.items).length;
    expect(totalFiltered).toBe(totalRaw);
  });
});
