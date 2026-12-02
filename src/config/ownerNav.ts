import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Award,
  BedDouble,
  Bell,
  Building2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Crown,
  FileCheck,
  FileSpreadsheet,
  Gift,
  Globe,
  HelpCircle,
  Home,
  IndianRupee,
  Landmark,
  Layers,
  Lock,
  Megaphone,
  MessageSquare,
  MessageSquareWarning,
  Moon,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserCog,
  UserMinus,
  UserPlus,
  Users,
  Utensils,
  Wallet,
  Wifi,
} from "lucide-react";

export type OwnerSection = "home" | "money" | "ai" | "people" | "property" | "more";

export interface OwnerNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  route: string;
  section: OwnerSection;
  permissionKey?: string;
  featureKey?: string;
  ownerOnly?: boolean;
  badge?: string;
  keywords: string[];
  aliases: string[];
}

export const OWNER_BOTTOM_TABS: Array<{
  id: Exclude<OwnerSection, "more">;
  label: string;
  route: string;
  icon: LucideIcon;
}> = [
  { id: "home", label: "Home", route: "/dashboard", icon: Home },
  { id: "money", label: "Money", route: "/money/dues", icon: Wallet },
  { id: "ai", label: "AI", route: "#ai", icon: Sparkles },
  { id: "people", label: "People", route: "/people/tenants", icon: Users },
  { id: "property", label: "Property", route: "/property/rooms", icon: Building2 },
];

export const OWNER_NAV_ITEMS: OwnerNavItem[] = [
  // Home
  {
    id: "home",
    label: "Home",
    icon: Home,
    route: "/dashboard",
    section: "home",
    permissionKey: "dashboard_view",
    keywords: ["home", "dashboard", "overview", "kpi", "analytics"],
    aliases: ["/", "/dashboard", "/kpis"],
  },

  // Money (SectionTabs order: Dues Package · Dues · Collection · Expense · Report · Bank)
  {
    id: "money-packages",
    label: "Dues Package",
    icon: Package,
    route: "/money/packages",
    section: "money",
    permissionKey: "account_view_dues",
    keywords: ["dues package", "packages", "fee types", "bulk dues", "electricity"],
    aliases: ["/money/packages"],
  },
  {
    id: "money-dues",
    label: "Dues",
    icon: IndianRupee,
    route: "/money/dues",
    section: "money",
    permissionKey: "account_view_dues",
    keywords: ["dues", "pending rent", "overdue", "remind", "unpaid"],
    aliases: ["/money", "/rent-payments/dues", "/rent-payments/pending", "/rent-payments/reminders"],
  },
  {
    id: "money-collection",
    label: "Collection",
    icon: Receipt,
    route: "/money/collection",
    section: "money",
    permissionKey: "account_view_dues",
    keywords: ["collection", "rent", "payments", "history", "register", "record payment"],
    aliases: ["/rent-payments", "/rent-payments/history"],
  },
  {
    id: "money-expenses",
    label: "Expense",
    icon: Wallet,
    route: "/money/expenses",
    section: "money",
    permissionKey: "expense_view",
    keywords: ["expense", "bills", "maintenance", "spending"],
    aliases: ["/expenses", "/expenses/categories", "/expenses/monthly"],
  },
  {
    id: "money-reports",
    label: "Report",
    icon: FileSpreadsheet,
    route: "/money/reports",
    section: "money",
    permissionKey: "account_view_reports",
    keywords: ["report", "export", "csv", "excel", "ledger", "statement"],
    aliases: ["/reports", "/reports/payments", "/reports/export"],
  },
  {
    id: "money-bank",
    label: "Bank",
    icon: Landmark,
    route: "/money/bank",
    section: "money",
    ownerOnly: true,
    keywords: ["bank", "upi", "settlement", "easebuzz", "gateway", "payout"],
    aliases: ["/bank", "/my-pgs/bank", "/settings/payment-kyc", "/settings/gateway-kyc"],
  },

  // People (SectionTabs order: Lead · Tenant · Old Tenant · Team)
  {
    id: "people-leads",
    label: "Lead",
    icon: UserPlus,
    route: "/people/leads",
    section: "people",
    permissionKey: "tenant_view",
    keywords: ["lead", "enquiry", "visit", "prospect"],
    aliases: ["/leads"],
  },
  {
    id: "people-tenants",
    label: "Tenant",
    icon: Users,
    route: "/people/tenants",
    section: "people",
    permissionKey: "tenant_view",
    keywords: ["tenant", "resident", "occupant", "bed", "vacant"],
    aliases: ["/people", "/tenants", "/tenants/add", "/tenants/vacant-rooms"],
  },
  {
    id: "people-old-tenants",
    label: "Old Tenant",
    icon: UserMinus,
    route: "/people/old-tenants",
    section: "people",
    permissionKey: "tenant_view",
    keywords: ["old tenant", "moved out", "past tenant", "vacated"],
    aliases: ["/people/old-tenants"],
  },
  {
    id: "people-team",
    label: "Team",
    icon: UserCog,
    route: "/people/team",
    section: "people",
    ownerOnly: true,
    keywords: ["team", "staff", "manager", "warden", "permissions", "roles"],
    aliases: ["/team", "/staff", "/staff/roles"],
  },

  // Property (SectionTabs order: Room · Listing · Complaint · Food)
  {
    id: "property-rooms",
    label: "Room",
    icon: BedDouble,
    route: "/property/rooms",
    section: "property",
    permissionKey: "room_view",
    keywords: ["room", "bed", "block", "floor", "structure", "layout"],
    aliases: ["/property", "/my-pgs/structure", "/my-pgs/rooms"],
  },
  {
    id: "property-listing",
    label: "Listing",
    icon: Globe,
    route: "/property/listing",
    section: "property",
    permissionKey: "room_view",
    keywords: ["listing", "public page", "post pg", "website", "qr"],
    aliases: ["/post-pg", "/public-listing", "/my-pgs/public-listing"],
  },
  {
    id: "property-complaints",
    label: "Complaint",
    icon: MessageSquareWarning,
    route: "/property/complaints",
    section: "property",
    permissionKey: "complaint_view_all",
    keywords: ["complaint", "ticket", "issue", "maintenance"],
    aliases: ["/complaints", "/operations"],
  },
  {
    id: "property-food",
    label: "Food",
    icon: Utensils,
    route: "/property/food",
    section: "property",
    permissionKey: "food_view_edit",
    keywords: ["food", "dining", "menu", "breakfast", "lunch", "dinner"],
    aliases: ["/food", "/food-menu", "/dining"],
  },

  // More (overflow & ⋮ menus)
  {
    id: "more-kyc",
    label: "KYC & Agreements",
    icon: ShieldCheck,
    route: "/tenants/kyc",
    section: "more",
    permissionKey: "tenant_view",
    keywords: ["kyc", "aadhaar", "agreement", "esign", "credits"],
    aliases: ["/kyc-queue", "/agreements"],
  },
  {
    id: "more-notice",
    label: "Notice Period",
    icon: Clock,
    route: "/tenants/notice-period",
    section: "more",
    permissionKey: "tenant_view",
    keywords: ["notice", "move out", "vacating"],
    aliases: ["/tenants/notice", "/tenants/onboarding", "/notice-period"],
  },
  {
    id: "more-guests",
    label: "Guest Requests",
    icon: UserCheck,
    route: "/tenants/guests",
    section: "more",
    permissionKey: "guest_view",
    keywords: ["guest", "visitor"],
    aliases: ["/check-guest-details", "/guests", "/guest-requests", "/operations/guests", "/operations/guest-requests"],
  },
  {
    id: "more-nightout",
    label: "Night Out",
    icon: Moon,
    route: "/nightout",
    section: "more",
    permissionKey: "nightout_view",
    keywords: ["night out", "curfew", "leave"],
    aliases: ["/night-out", "/tenants/night-out", "/operations/night-out"],
  },
  {
    id: "more-pg-details",
    label: "My PG Details",
    icon: Building2,
    route: "/my-pgs",
    section: "more",
    permissionKey: "multi_pg",
    keywords: ["pg details", "property", "onboarding", "add pg"],
    aliases: ["/onboarding"],
  },
  {
    id: "more-amenities",
    label: "Amenities",
    icon: ClipboardCheck,
    route: "/my-pgs/amenities",
    section: "more",
    permissionKey: "multi_pg",
    keywords: ["amenities", "facilities"],
    aliases: ["/my-pgs/facilities"],
  },
  {
    id: "more-restrictions",
    label: "House Rules",
    icon: Lock,
    route: "/my-pgs/restrictions",
    section: "more",
    permissionKey: "multi_pg",
    keywords: ["restrictions", "rules", "curfew"],
    aliases: [],
  },
  {
    id: "more-wifi",
    label: "WiFi Management",
    icon: Wifi,
    route: "/my-pgs/wifi",
    section: "more",
    permissionKey: "multi_pg",
    keywords: ["wifi", "internet", "password", "router"],
    aliases: [],
  },
  {
    id: "more-notices",
    label: "Notice Board",
    icon: Megaphone,
    route: "/my-pgs/notices",
    section: "more",
    permissionKey: "multi_pg",
    keywords: ["announcement", "notice board", "broadcast"],
    aliases: ["/notices"],
  },
  {
    id: "more-inventory",
    label: "Inventory & Assets",
    icon: Layers,
    route: "/settings/inventory",
    section: "more",
    permissionKey: "multi_pg",
    keywords: ["inventory", "assets", "furniture", "appliances"],
    aliases: ["/inventory"],
  },
  {
    id: "more-chat",
    label: "Group Chat",
    icon: MessageSquare,
    route: "/group-chat",
    section: "more",
    keywords: ["chat", "group chat", "community"],
    aliases: ["/chat"],
  },
  {
    id: "more-plans",
    label: "Plans & Billing",
    icon: Crown,
    route: "/plans",
    section: "more",
    ownerOnly: true,
    keywords: ["plan", "subscription", "billing", "invoice", "upgrade"],
    aliases: ["/subscription", "/subscription-plans"],
  },
  {
    id: "more-referrals",
    label: "Refer & Earn",
    icon: Gift,
    route: "/referrals",
    section: "more",
    ownerOnly: true,
    keywords: ["refer", "referral", "earn", "reward"],
    aliases: ["/refer-and-earn"],
  },
  {
    id: "more-activity",
    label: "Activity Logs",
    icon: Activity,
    route: "/activity-logs",
    section: "more",
    keywords: ["activity", "audit", "logs", "history"],
    aliases: ["/audit-logs", "/settings/activity-logs"],
  },
  {
    id: "more-notifications",
    label: "Notifications",
    icon: Bell,
    route: "/notifications",
    section: "more",
    keywords: ["notifications", "alerts"],
    aliases: [],
  },
  {
    id: "more-settings",
    label: "Settings & Profile",
    icon: Settings,
    route: "/settings",
    section: "more",
    keywords: ["settings", "profile", "theme", "dark mode", "delete account"],
    aliases: ["/account", "/notifications/preferences", "/settings/notifications"],
  },
  {
    id: "more-support",
    label: "Help & Support",
    icon: HelpCircle,
    route: "/support",
    section: "more",
    keywords: ["help", "support", "whatsapp", "tutorials", "faq"],
    aliases: ["/privacy-policy", "/terms-and-conditions", "/contact-us"],
  },
  {
    id: "more-tools",
    label: "Operations Tools",
    icon: FileCheck,
    route: "/operations/tools",
    section: "more",
    keywords: ["tools", "sprint"],
    aliases: ["/feature-catalogue", "/api-catalog", "/reference/api-catalog", "/eviction", "/refunds"],
  },
  {
    id: "more-more",
    label: "More",
    icon: Award,
    route: "/more",
    section: "more",
    keywords: ["more", "menu", "all features"],
    aliases: ["/menu"],
  },
];

export function getSectionItems(section: OwnerSection): OwnerNavItem[] {
  return OWNER_NAV_ITEMS.filter((item) => item.section === section);
}

export interface SidebarGroupChild {
  title: string;
  url: string;
  aliases?: string[];
  permissionKey?: string;
  featureKey?: string;
  ownerOnly?: boolean;
  badge?: string;
  isExternal?: boolean;
}

export interface SidebarGroupItem {
  title: string;
  url: string;
  icon: LucideIcon;
  permissionKey?: string;
  featureKey?: string;
  ownerOnly?: boolean;
  badge?: string;
  section?: string;
  aliases?: string[];
  children?: SidebarGroupChild[];
}

function toSidebarChildren(items: OwnerNavItem[]): SidebarGroupChild[] {
  return items.map((item) => ({
    title: item.label,
    url: item.route,
    aliases: item.aliases,
    permissionKey: item.permissionKey,
    featureKey: item.featureKey,
    ownerOnly: item.ownerOnly,
    badge: item.badge,
  }));
}

/** Single-source desktop sidebar items matching the 5-tab mobile architecture + More. */
export function getDesktopSidebarNav(): SidebarGroupItem[] {
  const home = OWNER_NAV_ITEMS.find((i) => i.id === "home");
  return [
    {
      title: home?.label || "Home",
      url: home?.route || "/dashboard",
      icon: home?.icon || Home,
      permissionKey: home?.permissionKey,
      aliases: home?.aliases,
    },
    {
      title: "Money",
      url: "/money/dues",
      icon: Wallet,
      children: toSidebarChildren(getSectionItems("money")),
    },
    {
      title: "People",
      url: "/people/tenants",
      icon: Users,
      children: toSidebarChildren(getSectionItems("people")),
    },
    {
      title: "Property",
      url: "/property/rooms",
      icon: Building2,
      children: toSidebarChildren(getSectionItems("property")),
    },
    {
      title: "More",
      url: "/more",
      icon: Award,
      children: toSidebarChildren(getSectionItems("more").filter((i) => i.id !== "more-more")),
    },
  ];
}
