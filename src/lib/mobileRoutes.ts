export const MOBILE_TAB_HIDDEN_PATHS = ["/tenants/add", "/team/add-staff"];

export function shouldHideMobileTabBar(pathname: string): boolean {
  return MOBILE_TAB_HIDDEN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function isMobileTabRoot(pathname: string): boolean {
  if (pathname === "/" || pathname === "/dashboard" || pathname === "/kpis") return true;
  if (pathname.startsWith("/money")) return true;
  if (pathname.startsWith("/people")) return true;
  if (pathname.startsWith("/property")) return true;
  if (pathname === "/tenants" || pathname === "/rent-payments" || pathname === "/my-pgs" || pathname === "/more") return true;
  return false;
}

export function getParentRoute(pathname: string): string {
  if (pathname.startsWith("/tenants/")) return "/people/tenants";
  if (pathname.startsWith("/rent-payments/")) return "/money/dues";
  if (pathname.startsWith("/my-pgs/")) return "/property/rooms";
  if (pathname.startsWith("/post-pg") || pathname.startsWith("/public-listing")) return "/property/listing";
  if (pathname === "/bank") return "/money/bank";
  if (pathname.startsWith("/inventory") || pathname.startsWith("/settings/inventory")) return "/settings";
  if (pathname.startsWith("/team/")) return "/people/team";
  if (pathname.startsWith("/settings")) return "/settings";
  return "/dashboard";
}

const TITLE_RULES: { test: (path: string) => boolean; title: string }[] = [
  { test: (p) => p === "/notifications", title: "Notifications" },
  { test: (p) => p === "/dashboard" || p === "/kpis" || p === "/", title: "Home" },
  { test: (p) => p === "/more" || p === "/menu", title: "More" },
  { test: (p) => p.startsWith("/money/packages"), title: "Dues Package" },
  { test: (p) => p.startsWith("/money/dues"), title: "Dues" },
  { test: (p) => p.startsWith("/money/collection"), title: "Collection" },
  { test: (p) => p.startsWith("/money/expenses"), title: "Expense" },
  { test: (p) => p.startsWith("/money/reports"), title: "Report" },
  { test: (p) => p.startsWith("/money/bank"), title: "Bank" },
  { test: (p) => p.startsWith("/money"), title: "Money" },
  { test: (p) => p.startsWith("/people/leads"), title: "Lead" },
  { test: (p) => p.startsWith("/people/old-tenants"), title: "Old Tenant" },
  { test: (p) => p.startsWith("/people/team"), title: "Team" },
  { test: (p) => p.startsWith("/people"), title: "People" },
  { test: (p) => p.startsWith("/property/rooms"), title: "Room" },
  { test: (p) => p.startsWith("/property/listing"), title: "Listing" },
  { test: (p) => p.startsWith("/property/complaints"), title: "Complaint" },
  { test: (p) => p.startsWith("/property/food"), title: "Food" },
  { test: (p) => p.startsWith("/property"), title: "Property" },
  { test: (p) => p === "/tenants/add", title: "Add tenant" },
  { test: (p) => p === "/tenants/kyc", title: "KYC" },
  { test: (p) => p.startsWith("/tenants/notice"), title: "Notice period" },
  { test: (p) => p.startsWith("/tenants/guests"), title: "Guests" },
  { test: (p) => p.startsWith("/tenants/") && p !== "/tenants", title: "Tenant" },
  { test: (p) => p.startsWith("/leads"), title: "Leads" },
  { test: (p) => p === "/tenants", title: "Tenants" },
  { test: (p) => p.startsWith("/rent-payments/history"), title: "Payment history" },
  { test: (p) => p.startsWith("/rent-payments/dues"), title: "Dues" },
  { test: (p) => p.startsWith("/rent-payments"), title: "Rent" },
  { test: (p) => p.startsWith("/my-pgs/structure") || p.startsWith("/my-pgs/rooms"), title: "Rooms & Beds" },
  { test: (p) => p.startsWith("/my-pgs/amenities"), title: "Amenities" },
  { test: (p) => p.startsWith("/my-pgs/restrictions"), title: "House Rules" },
  { test: (p) => p.startsWith("/my-pgs/wifi"), title: "WiFi" },
  { test: (p) => p.startsWith("/my-pgs/notices"), title: "Notices" },
  { test: (p) => p.startsWith("/my-pgs/bank") || p === "/bank", title: "Bank" },
  { test: (p) => p.startsWith("/post-pg") || p.includes("public-listing"), title: "Public Listing" },
  { test: (p) => p.startsWith("/onboarding"), title: "Add PG" },
  { test: (p) => p.startsWith("/my-pgs"), title: "My PG" },
  { test: (p) => p.startsWith("/complaints"), title: "Complaints" },
  { test: (p) => p.startsWith("/food"), title: "Food" },
  { test: (p) => p.includes("permissions"), title: "Permissions" },
  { test: (p) => p.startsWith("/team") || p.startsWith("/staff"), title: "Staff" },
  { test: (p) => p.startsWith("/reports"), title: "Reports" },
  { test: (p) => p.startsWith("/expenses"), title: "Expenses" },
  { test: (p) => p.startsWith("/inventory") || p.startsWith("/settings/inventory"), title: "Inventory" },
  { test: (p) => p.startsWith("/plans") || p.startsWith("/billing"), title: "Plans" },
  { test: (p) => p.startsWith("/settings"), title: "Settings" },
  { test: (p) => p.startsWith("/support"), title: "Support" },
  { test: (p) => p.startsWith("/nightout"), title: "Night out" },
  { test: (p) => p.startsWith("/referrals"), title: "Referrals" },
  { test: (p) => p.startsWith("/activity-logs") || p.startsWith("/audit-logs"), title: "Activity logs" },
];

export function getMobilePageTitle(pathname: string): string {
  const match = TITLE_RULES.find((rule) => rule.test(pathname));
  return match?.title ?? "PG Ease";
}
